#!/usr/bin/env node
// cairn-media-seed: seeds cf's LOCAL R2 simulation with every media-library object from a
// deployed cairn site, so a local serve shows real media with no deploy. A thin shell over run.ts
// and assemble.ts, where the unit tests reach the logic: parse the flags, resolve the bucket name
// off the site's cloudflare.config.ts, read the committed media manifest, run the sync, print the
// summary. Bad flags or an unresolved bucket exit 2; a failed item exits 1; a clean run exits 0.
import { readCloudflareConfig } from '@glw907/cairn-cms/internal';
import {
  normalizeManifest,
  parseArgs,
  r2Buckets,
  resolveBucket,
  stripControlChars,
  USAGE,
  type R2BucketEntry,
} from './assemble.js';
import { readFileUnder, realDeps, seedMedia } from './run.js';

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
  // An explicit --bucket needs no config, so the read happens only without one. A config that
  // can't be read prints the reader's reason, then the bucket error that names --bucket.
  let buckets: R2BucketEntry[] | null = null;
  if (args.bucket === undefined) {
    try {
      buckets = r2Buckets(await readCloudflareConfig(cwd));
    } catch (err) {
      if ((err as { conditionId?: unknown }).conditionId !== 'config.cloudflare-config-unreadable') throw err;
      console.error(`cairn-media-seed: ${(err as Error).message}`);
    }
  }
  const bucket = resolveBucket(args.bucket, buckets);
  if ('error' in bucket) {
    console.error(`cairn-media-seed: ${bucket.error}`);
    process.exitCode = 2;
    return;
  }

  const manifestText = await readFileUnder(cwd, 'src/content/.cairn/media.json');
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
