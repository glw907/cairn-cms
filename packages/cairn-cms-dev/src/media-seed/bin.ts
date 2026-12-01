#!/usr/bin/env node
// cairn-media-seed: seeds wrangler's LOCAL R2 simulator with every media-library object from a
// deployed cairn site, so `vite dev` serves real media with no deploy. A thin shell over run.ts
// and assemble.ts, where the unit tests reach the logic: parse the flags, resolve the bucket name
// off the site's wrangler config, read the committed media manifest, run the sync, print the
// summary. Bad flags or an unresolved bucket exit 2; a failed item exits 1; a clean run exits 0.
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { readR2Buckets } from './wrangler-config.js';
import { normalizeManifest, parseArgs, resolveBucket, stripControlChars, USAGE } from './assemble.js';
import { assertContained, realDeps, seedMedia } from './run.js';

/** Parse `text` as JSON, or null when it is absent or does not parse. */
function parseJsonOrNull(text: string | null): unknown {
  if (text === null) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

async function main(): Promise<void> {
  let args: ReturnType<typeof parseArgs>;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exitCode = 2;
    return;
  }

  if ('help' in args) {
    console.log(USAGE);
    return;
  }

  const cwd = process.cwd();
  const readFileUnderCwd = async (relPath: string): Promise<string | null> => {
    const resolved = resolve(cwd, relPath);
    assertContained(resolved, cwd, `read outside the project directory: ${relPath}`);
    try {
      return await readFile(resolved, 'utf8');
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null;
      throw err;
    }
  };

  const r2Buckets = await readR2Buckets(readFileUnderCwd);
  const bucket = resolveBucket(args.bucket, r2Buckets);
  if ('error' in bucket) {
    console.error(`cairn-media-seed: ${bucket.error}`);
    process.exitCode = 2;
    return;
  }

  const manifestText = await readFileUnderCwd('src/content/.cairn/media.json');
  const items = normalizeManifest(parseJsonOrNull(manifestText));

  const result = await seedMedia(items, args.from, args.headers, bucket.value, realDeps(cwd));
  for (const failure of result.failures) {
    // stripControlChars is defense in depth: normalizeManifest already screens the slug shape
    // that reaches seedMedia through the manifest, but a printed value gets no second chance.
    console.error(`FAILED ${stripControlChars(failure.slug)}: ${failure.message}`);
  }
  console.log(
    `cairn-media-seed: ${result.ok} synced, ${result.failed} failed, of ${result.total} manifest entries`
  );
  process.exitCode = result.failed > 0 ? 1 : 0;
}

await main();
