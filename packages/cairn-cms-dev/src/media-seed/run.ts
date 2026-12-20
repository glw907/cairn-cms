// cairn-media-seed's sync loop: download each manifest row from the deployed site and write it
// into cf's local R2 simulation, under the same content-addressed key the media route
// reads. Every side effect (network, filesystem, the cf subprocess) goes through the
// injected SeedDeps, so this stays testable without a network or a real cf install;
// realDeps builds the real ones for the bin. A per-item failure is caught and counted, never
// abandoning the rest of the run.
import { mkdtempSync, writeFileSync, rmSync, realpathSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, dirname, basename, resolve, sep } from 'node:path';
import { r2Key } from '@glw907/cairn-cms/internal';
import { contentTypeForExt, downloadUrl } from './assemble.js';
import type { SeedItem } from './assemble.js';

/**
 * The filesystem, network, and subprocess seams one seed run needs. `writeTempFile` and
 *  `cleanup` own their temp directory so the run loop never touches path construction;
 *  `putObject` is the `cf r2 objects put --local` call.
 */
export interface SeedDeps {
  fetch: typeof fetch;
  /** Write bytes to a fresh temp file named `name` and return its path. */
  writeTempFile: (name: string, bytes: Uint8Array) => string;
  /** Remove whatever `writeTempFile` created for this run. Called once, after the loop. */
  cleanup: () => void;
  /** Write `filePath`'s bytes into `bucket` at `key` in the local R2 simulation, storing `contentType`. */
  putObject: (bucket: string, key: string, filePath: string, contentType: string) => void;
}

/** One item's sync failure: its slug and the error message. */
interface SeedFailure {
  slug: string;
  message: string;
}

/** A seed run's outcome: how many of the manifest's items synced, how many failed, and why. */
export interface SeedResult {
  total: number;
  ok: number;
  failed: number;
  failures: SeedFailure[];
}

/**
 * Download every item from `from` (with `headers` on each request) and write it into `bucket`
 *  in the local R2 simulation. Idempotent: re-running overwrites each key with the same bytes.
 *  Resolves once every item has been attempted; a failed item is recorded in `failures` rather
 *  than stopping the run.
 */
export async function seedMedia(
  items: SeedItem[],
  from: string,
  headers: Record<string, string>,
  bucket: string,
  deps: SeedDeps
): Promise<SeedResult> {
  let ok = 0;
  const failures: SeedFailure[] = [];

  for (const item of items) {
    try {
      // r2Key validates hash and ext before any network call or byte is written:
      // normalizeManifest already screens the manifest for this shape, but a hostile item
      // reaching this loop by some other path must still be refused before deps.fetch ever
      // runs, not merely before deps.writeTempFile.
      const key = r2Key(item.hash, item.ext);
      const res = await deps.fetch(downloadUrl(from, item), { headers });
      if (!res.ok) throw new Error(`HTTP ${res.status} for asset ${item.hash}.${item.ext}`);
      const bytes = new Uint8Array(await res.arrayBuffer());
      const file = deps.writeTempFile(`${item.hash}.${item.ext}`, bytes);
      deps.putObject(bucket, key, file, contentTypeForExt(item.ext));
      ok++;
    } catch (err) {
      failures.push({ slug: item.slug, message: err instanceof Error ? err.message : String(err) });
    }
  }

  deps.cleanup();
  return { total: items.length, ok, failed: failures.length, failures };
}

/** Whether `candidate` is `boundary` itself or lives under it, comparing two already-resolved paths. */
function isWithin(candidate: string, boundary: string): boolean {
  return candidate === boundary || candidate.startsWith(boundary + sep);
}

/**
 * `path`'s real, symlink-resolved location. `path` need not exist yet (a temp file about to be
 *  written, a manifest that may be absent): the nearest existing ancestor is realpath'd, and any
 *  not-yet-existing trailing segments are reattached unresolved, since nothing can symlink from a
 *  path that does not exist. Lets a containment check see through a symlink planted anywhere
 *  between the nominal path and its real location, not only through a literal `..` segment.
 */
function realpathNearestAncestor(path: string): string {
  try {
    return realpathSync(path);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err;
    const parent = dirname(path);
    if (parent === path) return path;
    return join(realpathNearestAncestor(parent), basename(path));
  }
}

/**
 * Throw unless `path` lives under `boundary`, both nominally and after symlink resolution.
 *  `join()` and `resolve()` do not contain, so a segment carrying enough `..` walks the nominal
 *  path outside; the textual check catches that. A symlink planted under the boundary (or under
 *  one of its ancestors) can still resolve outside at I/O time, so the real location is checked
 *  too. `boundary` must exist.
 */
function assertContained(path: string, boundary: string, refusal: string): void {
  if (!isWithin(path, boundary) || !isWithin(realpathNearestAncestor(path), realpathSync(boundary))) {
    throw new Error(`cairn-media-seed: refusing to ${refusal}`);
  }
}

/**
 * Read `relPath` under `cwd` as text, or null when it doesn't exist. The path is refused before
 *  any read when it resolves outside `cwd`, by `..` segments or through a symlink.
 */
export async function readFileUnder(cwd: string, relPath: string): Promise<string | null> {
  const resolved = resolve(cwd, relPath);
  assertContained(resolved, cwd, `read outside the project directory: ${relPath}`);
  try {
    return await readFile(resolved, 'utf8');
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw err;
  }
}

/** The real filesystem and subprocess deps: a fresh temp dir per run, and the site's cf CLI. */
export function realDeps(cwd: string): SeedDeps {
  const dir = mkdtempSync(join(tmpdir(), 'cairn-media-seed-'));
  return {
    fetch: globalThis.fetch,
    writeTempFile(name, bytes) {
      const file = join(dir, name);
      // normalizeManifest already screens the hash/ext a name is built from; this is defense in
      // depth for a caller that does not.
      assertContained(file, dir, `write outside the temp directory: ${name}`);
      writeFileSync(file, bytes);
      return file;
    },
    cleanup() {
      rmSync(dir, { recursive: true, force: true });
    },
    putObject(bucket, key, filePath, contentType) {
      execFileSync(
        'npx',
        [
          'cf',
          'r2',
          'objects',
          'put',
          key,
          '--bucket-name',
          bucket,
          '--file',
          filePath,
          '--content-type',
          contentType,
          '--local',
        ],
        { cwd, stdio: 'pipe' }
      );
    },
  };
}
