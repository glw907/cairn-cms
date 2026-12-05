// cairn-cms: the media manifest, a small git-committed record with one row per stored asset. It
// carries the human layer that the bytes cannot (display name, alt text, original filename) and is
// the dedup lookup: an ingest checks the content-hash prefix here before storing, so the same bytes
// are never stored twice. It mirrors the content manifest in ../content/manifest.ts, keyed by the
// 16-hex content-hash prefix rather than concept and id.
import { HASH_RE } from '../content/media-reference.js';

/**
 * One stored asset's row: its content hash, its human layer, and its byte and pixel facts. The
 *  `contentType` is the stored MIME type, so the delivery route serves it verbatim rather than
 *  guessing from the extension. `width` and `height` are null when no dimensions are known (the
 *  client is the only dimension source and a Worker cannot re-derive them). This is the source
 *  record; `MediaLibraryEntry` (`library-entry.ts`) projects it for the picker and drops `sha256`
 *  and `originalFilename`, since neither is display-safe or picker-relevant.
 * @public
 */
export interface MediaEntry {
  /** The 16-hex content-hash prefix that names the bytes and keys this row in the manifest. */
  hash: string;
  /** The full content hash, kept for a stronger dedup check than the 16-hex prefix alone can give. */
  sha256: string;
  /** The cosmetic display slug in the media: token and the delivery path. */
  slug: string;
  /** The editable human name shown on the Library row. */
  displayName: string;
  /** The name the file arrived with, kept for provenance even after the slug and display name change. */
  originalFilename: string;
  /** The alt text carried into a new placement; empty is the needs-alt signal. */
  alt: string;
  /** The bare file extension (no dot), for example `webp`. */
  ext: string;
  /** The stored MIME type the delivery route serves verbatim rather than guessing from the extension. */
  contentType: string;
  /** The stored byte size, read from disk at ingest rather than trusted from the client. */
  bytes: number;
  /** The pixel width, or null when the client that uploaded it reported none. */
  width: number | null;
  /** The pixel height, or null when the client that uploaded it reported none. */
  height: number | null;
  /** The ISO timestamp the bytes were first stored, the Library's sortable "Added" column. */
  createdAt: string;
}

/**
 * The whole stored-asset record, keyed by the 16-hex content-hash prefix.
 * @public
 */
export type MediaManifest = Record<string, MediaEntry>;

/**
 * Parse a committed media manifest. Tolerant: an empty, missing, null, or non-object input yields
 *  an empty manifest, so a first ingest into a site with no manifest file reads a clean `{}`. A valid
 *  object is returned as the manifest.
 */
export function parseMediaManifest(json: unknown): MediaManifest {
  if (!json || typeof json !== 'object' || Array.isArray(json)) return {};
  return json as MediaManifest;
}

/**
 * Read a committed `media.json` body, as a backend read returns it. A missing file (`null`) or a
 *  body that does not parse reads as an empty manifest. The committed file is always cairn's own
 *  serialization, so the parse guard covers only a hand-edited or truncated file.
 */
export function readMediaManifest(raw: string | null): MediaManifest {
  if (raw === null) return {};
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return {};
  }
  return parseMediaManifest(json);
}

/**
 * Read the committed media manifest from an `import.meta.glob` eager result, degrading a missing
 *  file to an empty manifest. A static import of an absent `media.json` fails the Vite build before
 *  any runtime degrade can run, so a fresh site with no manifest cannot build. A glob result is the
 *  build-safe read: `import.meta.glob` returns `{}` when nothing matches rather than throwing, and
 *  this helper extracts the single matched value and parses it, so a missing file reads a clean `{}`.
 * @param globResult - The eager glob result for the committed manifest, an empty object when the
 *  file is absent. The consumer passes
 *  `import.meta.glob('<path-to-media.json>', { eager: true, import: 'default' })`.
 * @public
 */
export function readCommittedManifest(globResult: Record<string, unknown>): MediaManifest {
  return parseMediaManifest(Object.values(globResult)[0]);
}

/**
 * Validate one posted value as a MediaEntry, returning it narrowed or undefined. The trust boundary
 *  for an optimistic record the client re-posts: the upload action server-owned each field at
 *  creation, but a re-post is untrusted, so every field is re-checked. A `hash` must be the 16-hex
 *  content-hash prefix.
 */
function validateMediaEntry(value: unknown): MediaEntry | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const e = value as Record<string, unknown>;
  const isString = (v: unknown): v is string => typeof v === 'string';
  const isNumOrNull = (v: unknown): v is number | null => v === null || typeof v === 'number';
  if (typeof e.hash !== 'string' || !HASH_RE.test(e.hash)) return undefined;
  if (!isString(e.sha256)) return undefined;
  if (!isString(e.slug) || !isString(e.displayName) || !isString(e.originalFilename)) return undefined;
  if (!isString(e.alt) || !isString(e.ext) || !isString(e.contentType)) return undefined;
  if (typeof e.bytes !== 'number' || !Number.isFinite(e.bytes)) return undefined;
  if (!isNumOrNull(e.width) || !isNumOrNull(e.height)) return undefined;
  if (!isString(e.createdAt)) return undefined;
  return {
    hash: e.hash,
    sha256: e.sha256,
    slug: e.slug,
    displayName: e.displayName,
    originalFilename: e.originalFilename,
    alt: e.alt,
    ext: e.ext,
    contentType: e.contentType,
    bytes: e.bytes,
    width: e.width,
    height: e.height,
    createdAt: e.createdAt,
  };
}

/**
 * Parse the posted `media` field into a validated list of MediaEntry rows. The field arrives as a
 *  JSON string (the usual form-post shape), an already-parsed array, or junk. A string is JSON-parsed
 *  inside a try/catch that yields `[]` on a parse failure; a non-string array is taken directly;
 *  anything else yields `[]`. Each element is validated and a failing element is dropped, so a partly
 *  malformed post still lands its good rows. This is the trust boundary for the client's optimistic
 *  records.
 */
export function parseMediaEntries(value: unknown): MediaEntry[] {
  let raw: unknown = value;
  if (typeof value === 'string') {
    try {
      raw = JSON.parse(value);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(raw)) return [];
  const entries: MediaEntry[] = [];
  for (const item of raw) {
    const entry = validateMediaEntry(item);
    if (entry) entries.push(entry);
  }
  return entries;
}

/**
 * Set the entry under its hash, replacing any same-hash row. Returns a new manifest and leaves
 *  the input untouched, so a caller's prior manifest reference stays valid. The ingest path's patch.
 */
export function upsertMediaEntry(manifest: MediaManifest, entry: MediaEntry): MediaManifest {
  return { ...manifest, [entry.hash]: entry };
}

/**
 * Drop the entry under the given hash, returning a new manifest and leaving the input untouched.
 *  Removing an absent hash is a no-op that still returns an equivalent new manifest. The safe-delete
 *  path's patch.
 */
export function removeMediaEntry(manifest: MediaManifest, hash: string): MediaManifest {
  const { [hash]: _removed, ...rest } = manifest;
  return rest;
}

/**
 * Serialize canonically: the top-level hash keys sorted ascending, two-space pretty, and a trailing
 *  newline, so the committed file diffs cleanly in a PR and a re-serialization is byte-identical.
 */
export function serializeMediaManifest(manifest: MediaManifest): string {
  const sorted: MediaManifest = {};
  for (const hash of Object.keys(manifest).sort()) {
    sorted[hash] = manifest[hash];
  }
  return `${JSON.stringify(sorted, null, 2)}\n`;
}
