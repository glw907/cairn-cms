// cairn-media-seed's assembly: the flag parser, the manifest normalizer, the download URL
// derivation, and the bucket-name resolution, all pure functions so the bin stays a thin
// wrapper, the same split the manifest command's helpers use.
import { parseMediaManifest, HASH_RE, R2_EXT_RE, type CloudflareConfig } from '@glw907/cairn-cms/internal';

/** Printed for `--help` and on a rejected argument, at exit 0 and exit 2 respectively. */
export const USAGE = [
  "Usage: cairn-media-seed --from <base-url> [--header 'Name: value']... [--bucket <name>] [--help]",
  '',
  '  --from    Required. The deployed site to download from; each manifest entry is fetched from',
  '            <base-url>/media/<slug>.<hash>.<ext>. A trailing slash is tolerated.',
  '  --header  Repeatable; sent on every download. A later header with the same name, spelled the same way, wins.',
  '  --bucket  The R2 bucket name to write into. Wins over cloudflare.config.ts; without it the',
  '            bucket of the config\'s sole R2 binding is used.',
  '  --help    Print this message and exit 0, without requiring --from.',
  '',
  'Exit codes: 0 every entry synced, or the manifest holds none; 1 at least one entry failed',
  '(each prints FAILED <slug>: <message> to stderr); 2 bad flags or no resolvable bucket name.',
].join('\n');

/** The parsed CLI flags: the deployed site to download from, any auth headers, and an optional explicit bucket name. */
export interface MediaSeedArgs {
  from: string;
  headers: Record<string, string>;
  bucket?: string;
}

/** `--help` printed `USAGE` and exited before `--from` (or anything else) was required. */
export interface MediaSeedHelpArgs {
  help: true;
}

/**
 * Parse the bin's argv. `--help` short-circuits everything else, including the otherwise-required
 *  `--from`. Absent that, throws with a usage line on a missing `--from`, an unknown flag, a flag
 *  with no value, or a `--header` that is not `Name: value`. A later `--header` for the same name
 *  overwrites an earlier one.
 */
export function parseArgs(argv: string[]): MediaSeedArgs | MediaSeedHelpArgs {
  if (argv.includes('--help')) return { help: true };

  let from: string | undefined;
  let bucket: string | undefined;
  const headers: Record<string, string> = {};

  for (let i = 0; i < argv.length; ) {
    const flag = argv[i];
    if (flag === '--from' || flag === '--bucket' || flag === '--header') {
      const value = argv[i + 1];
      if (value === undefined || value.startsWith('--')) {
        throw new Error(`${flag} needs a value\n${USAGE}`);
      }
      if (flag === '--from') from = value;
      else if (flag === '--bucket') bucket = value;
      else {
        const colon = value.indexOf(':');
        if (colon <= 0) throw new Error(`--header must be 'Name: value', got "${value}"\n${USAGE}`);
        headers[value.slice(0, colon).trim()] = value.slice(colon + 1).trim();
      }
      i += 2;
      continue;
    }
    throw new Error(`unknown argument ${flag}\n${USAGE}`);
  }

  if (from === undefined) throw new Error(`--from is required\n${USAGE}`);
  const args: MediaSeedArgs = { from, headers };
  if (bucket !== undefined) args.bucket = bucket;
  return args;
}

/** One manifest row this tool needs: the fields that build the download URL and the R2 key. */
export interface SeedItem {
  slug: string;
  hash: string;
  ext: string;
}

/**
 * The shape `slugifyFilename` (`media/naming.ts`) always produces: lowercase alphanumeric runs
 *  joined by single internal hyphens, no leading or trailing hyphen. `hash` and `ext` are
 *  screened against `r2Key`'s grammar; `slug` carries no such check downstream, so it is the
 *  one field a hostile manifest could otherwise smuggle unscreened into the download URL and the
 *  failure line printed for it.
 */
const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/**
 * Normalize a parsed `media.json` body (or `null` for a missing file) into the rows this tool
 *  seeds. A row missing `slug`, `hash`, or `ext`, whose `slug` does not satisfy the shape
 *  `slugifyFilename` produces (`SLUG_RE`), or whose `hash`/`ext` does not satisfy the same shape
 *  `r2Key` requires (`HASH_RE`/`R2_EXT_RE`, `media/naming.ts`), is dropped rather than failing
 *  the whole run, the same per-item tolerance the sync loop itself uses. This is the earliest
 *  choke point: a hostile row (a `slug`, `hash`, or `ext` carrying path-traversal segments)
 *  never reaches the write loop at all.
 */
export function normalizeManifest(json: unknown): SeedItem[] {
  const manifest = parseMediaManifest(json);
  const items: SeedItem[] = [];
  for (const entry of Object.values(manifest)) {
    const { slug, hash, ext } = entry as { slug?: unknown; hash?: unknown; ext?: unknown };
    if (
      typeof slug === 'string' &&
      typeof hash === 'string' &&
      typeof ext === 'string' &&
      SLUG_RE.test(slug) &&
      HASH_RE.test(hash) &&
      R2_EXT_RE.test(ext)
    ) {
      items.push({ slug, hash, ext });
    }
  }
  return items;
}

/**
 * Strip C0 control characters and DEL from `s`. Defense in depth for the one printed value the
 *  bin's failure line carries, a `SeedFailure`'s `slug`: `normalizeManifest` already screens
 *  every slug it produces against `SLUG_RE`, so this only matters for a caller that reaches the
 *  print path some other way.
 */
export function stripControlChars(s: string): string {
  return s.replace(/[\x00-\x1f\x7f]/g, '');
}

/**
 * The deployed site's public delivery URL for one manifest row: `<from>/media/<slug>.<hash>.<ext>`,
 *  the slug form the media route serves. A trailing slash on `from` is tolerated.
 */
export function downloadUrl(from: string, item: SeedItem): string {
  return `${from.replace(/\/+$/, '')}/media/${item.slug}.${item.hash}.${item.ext}`;
}

/** The delivery content types by extension, matching what the upload pipeline stores. */
const CONTENT_TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  webp: 'image/webp',
  avif: 'image/avif',
};

/**
 * The content type to store with a seeded object, so local dev serves the same `Content-Type`
 *  production does (an object put with none falls back to the route's octet-stream default).
 */
export function contentTypeForExt(ext: string): string {
  return CONTENT_TYPES[ext.toLowerCase()] ?? 'application/octet-stream';
}

/**
 * One R2 binding the site's Cloudflare config declares: the Worker binding name and, when declared,
 *  the bucket's real name. `resolveBucket` reads these to find the bucket the upload targets.
 */
export interface R2BucketEntry {
  binding: string;
  bucketName?: string;
}

/** The R2 bindings of a site's Cloudflare config, in the order the config declares them. */
export function r2Buckets(config: CloudflareConfig): R2BucketEntry[] {
  return config.bindings
    .filter((b) => b.kind === 'r2')
    .map((b) => ({ binding: b.binding, bucketName: b.resource }));
}

/** The resolved R2 bucket name, or the reason it could not be resolved. */
export type BucketResolution = { value: string } | { error: string };

/**
 * Resolve the R2 bucket name to write into: an explicit `--bucket` flag always wins; failing
 *  that, the bucket of the config's one R2 binding is used. Any other shape (no readable config,
 *  no R2 binding, several, or one with no bucket name) is an error naming `--bucket` as the fix.
 */
export function resolveBucket(
  bucketFlag: string | undefined,
  r2Buckets: R2BucketEntry[] | null
): BucketResolution {
  if (bucketFlag !== undefined) return { value: bucketFlag };
  if (r2Buckets === null) {
    return { error: 'no Cloudflare config was read; pass --bucket <name>' };
  }
  if (r2Buckets.length === 0) {
    return { error: 'cloudflare.config.ts declares no R2 binding; pass --bucket <name>' };
  }
  if (r2Buckets.length > 1) {
    const names = r2Buckets.map((b) => b.binding).join(', ');
    return {
      error: `cloudflare.config.ts declares ${r2Buckets.length} R2 bindings (${names}); pass --bucket <name> to pick one`,
    };
  }
  const [only] = r2Buckets;
  if (only.bucketName === undefined) {
    return {
      error: `R2 binding "${only.binding}" names no bucket; pass --bucket <name>`,
    };
  }
  return { value: only.bucketName };
}
