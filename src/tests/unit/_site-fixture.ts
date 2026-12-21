// cairn-cms: a fixture version of the packed engine and dev package, made from named edits. npm's
// cache keys a tarball by name and version, so two different builds under one version can serve
// the stale one. Each fixture's version therefore carries a hash of the packed bytes and its edits,
// and a caller that must defeat every warm cache adds a part unique to the run.
import { createHash, randomBytes } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { parsePackManifest } from './_pack-manifest.js';
import { runOrThrow, type PackedPackage, type SitePack } from './_site-pack.js';

/**
 * One edit to a packed file, by its path inside the package: a new text, `null` to remove the
 * file, or a function of the old text. A function that returns the text unchanged throws, so an
 * edit that no longer matches the package fails the fixture instead of passing as a no-op.
 */
export type FixtureEdit = string | null | ((text: string) => string);

/** What a fixture changes from the packed working tree. */
export interface FixtureSpec {
  /** Edits to the engine package, keyed by path inside it, such as `dist/scaffold/shell.js`. */
  readonly engine?: Readonly<Record<string, FixtureEdit>>;
  /** Edits to the dev package, keyed the same way. */
  readonly dev?: Readonly<Record<string, FixtureEdit>>;
  /** Adds a random part to the version, so no cache can hold this fixture from an earlier run. */
  readonly unique?: boolean;
}

/** A fixture: both packages repacked under one version. */
export interface Fixture {
  readonly version: string;
  readonly engine: PackedPackage;
  readonly dev: PackedPackage;
}

/** Folds an edit into the version hash; a function contributes its source text. */
function editKey(edits: Readonly<Record<string, FixtureEdit>> | undefined): [string, string | null][] {
  return Object.entries(edits ?? {})
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([path, edit]) => [path, typeof edit === 'function' ? `fn:${edit.toString()}` : edit]);
}

/** The version a fixture carries: the packed version, then `fixture-<hash>` as a prerelease part. */
async function fixtureVersion(pack: SitePack, spec: FixtureSpec): Promise<string> {
  const hash = createHash('sha256');
  for (const packed of [pack.engine, pack.dev]) hash.update(await readFile(packed.tarball));
  hash.update(JSON.stringify({ engine: editKey(spec.engine), dev: editKey(spec.dev) }));
  if (spec.unique) hash.update(randomBytes(16));
  const base = pack.engine.manifest.version;
  return `${base}${base.includes('-') ? '.' : '-'}fixture-${hash.digest('hex').slice(0, 8)}`;
}

/** Extracts one tarball, applies its edits and the version, and packs it again into `outDir`. */
async function repack(
  pack: SitePack,
  packed: PackedPackage,
  edits: Readonly<Record<string, FixtureEdit>>,
  version: string,
  outDir: string,
): Promise<PackedPackage> {
  const work = await mkdtemp(join(outDir, 'work-'));
  try {
    await runOrThrow('tar', ['-xzf', packed.tarball, '-C', work], { cwd: work });
    const root = join(work, 'package');
    for (const [path, edit] of Object.entries(edits)) {
      const file = join(root, path);
      if (edit === null) {
        await rm(file);
      } else if (typeof edit === 'string') {
        await mkdir(dirname(file), { recursive: true });
        await writeFile(file, edit);
      } else {
        const before = await readFile(file, 'utf8');
        const after = edit(before);
        if (after === before) throw new Error(`the fixture edit to ${path} changed nothing`);
        await writeFile(file, after);
      }
    }
    const manifestPath = join(root, 'package.json');
    const manifest = { ...JSON.parse(await readFile(manifestPath, 'utf8')), version } as PackedPackage['manifest'];
    await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
    const stdout = await runOrThrow(
      'npm',
      ['pack', '--ignore-scripts', '--json', '--cache', pack.cache, '--pack-destination', outDir],
      { cwd: root },
    );
    const [entry] = parsePackManifest(stdout) as [{ filename: string }];
    return { tarball: join(outDir, entry.filename), manifest };
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}

/**
 * Makes a fixture from the packed working tree. Both packages take the fixture's version, so a
 * site pins them as a pair; a test that needs them apart publishes two fixtures and tags them.
 * The tarballs land in a folder inside the pack's, which the pack's removal takes with it.
 */
export async function makeFixture(pack: SitePack, spec: FixtureSpec = {}): Promise<Fixture> {
  const version = await fixtureVersion(pack, spec);
  const outDir = join(pack.dir, `fixture-${version}`);
  await mkdir(outDir, { recursive: true });
  const [engine, dev] = await Promise.all([
    repack(pack, pack.engine, spec.engine ?? {}, version, outDir),
    repack(pack, pack.dev, spec.dev ?? {}, version, outDir),
  ]);
  return { version, engine, dev };
}
