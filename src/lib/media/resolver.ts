// cairn-cms: the media: reference resolvers. createMediaResolver closes over the committed manifest
// and the site's media config for a build or request-time render; manifestMediaResolver reads the
// lean mediaTargets projection for the admin preview.
import type { MediaRef } from '../content/media-reference.js';
import type { MediaManifest } from './manifest.js';
import { publicPath, DEFAULT_MEDIA_BASE } from './naming.js';
import { normalizeMedia } from './config.js';
import type { MediaConfig } from '../content/types.js';
import { log } from '../log/emit.js';
import { CairnError } from '../diagnostics/error.js';

/**
 * The per-image layout detail beyond the plain delivery URL: known intrinsic dimensions, omitted
 *  when unknowable, never guessed.
 */
export interface MediaImageDetail {
  /** The asset's stored pixel width, when the manifest entry recorded one. */
  width?: number;
  /** The asset's stored pixel height, when the manifest entry recorded one. */
  height?: number;
}

/**
 * A `MediaResolve` enriched with the optional per-image detail side channel `createMediaResolver`
 *  attaches to its returned function. `remarkResolveMedia` reads it when present to emit
 *  width/height on the rendered `<img>`; a hand-rolled `resolveMedia` carries no such
 *  property and the image keeps resolving to its bare src exactly as before this detail existed. The
 *  `MediaResolve` calling contract itself, `(ref) => string | undefined`, never changes: this is a
 *  same-object side channel, not a widened return type, so an existing custom resolver and every
 *  existing caller of the plain string result (the frontmatter hero projection, for one) are
 *  unaffected.
 */
export type MediaResolveWithDetail = MediaResolve & {
  imageDetail?: (ref: MediaRef) => MediaImageDetail | undefined;
};

/**
 * Resolve a media reference to its delivery URL. `undefined` is a preview miss (the plugin marks
 *  the image broken); a resolver that throws is the build backstop (the error propagates out of
 *  render and fails the build), exactly like LinkResolve.
 * @public
 */
export type MediaResolve = (ref: MediaRef) => string | undefined;

/**
 * Build the per-call media resolver, closing over the manifest and the site's media config. The
 *  returned resolver looks a ref's content hash up in the manifest and builds the canonical delivery
 *  path from the manifest entry's slug and ext, not the token's, so a rename never breaks the
 *  reference. It returns the bare full-size path. It returns undefined when
 *  media is off or no entry carries the hash (the preview-miss backstop), unless `opts.strict` makes
 *  a miss with media on throw.
 * @remarks
 * Pass the same `media` object the adapter receives, so the two normalizations agree. The resolved
 * `<img>` also gains intrinsic `width` and `height` when the entry recorded them; an unknown
 * dimension is left off, never guessed. A raw external image is untouched.
 * @public
 */
export function createMediaResolver(
  media: MediaConfig | undefined,
  manifest: MediaManifest,
  opts: {
    /**
     * Throw a `cairn:`-prefixed error on a hash with no manifest row while media is on, so a
     *  prerender or request-time render fails on a broken reference instead of shipping
     *  `src="#"`. Media off stays silent, and a preview passes its own resolver, so previews keep
     *  marking misses broken. Defaults to false.
     */
    strict?: boolean;
  } = {},
): MediaResolve {
  const resolved = normalizeMedia(media);
  const resolve: MediaResolveWithDetail = (ref: MediaRef): string | undefined => {
    if (!resolved.enabled) return undefined;
    const entry = manifest[ref.hash];
    if (!entry) {
      if (opts.strict) throw new CairnError('content.entries-invalid', { message: `cairn: media asset "${ref.hash}" not found in the manifest` });
      // A real miss: media is on but the hash has no manifest row, the broken-reference case. The
      // media-off path above stays silent, since an unresolved token there is expected, not a fault.
      log.warn('media.resolve_missing', { hash: ref.hash });
      return undefined;
    }
    return publicPath(entry.slug, entry.hash, entry.ext);
  };
  // The side channel remarkResolveMedia reads for the rendered <img>'s width/height. Kept
  // separate from the resolve function's return so the MediaResolve contract stays exactly
  // `(ref) => string | undefined`.
  resolve.imageDetail = (ref: MediaRef): MediaImageDetail | undefined => {
    if (!resolved.enabled) return undefined;
    const entry = manifest[ref.hash];
    if (!entry) return undefined;
    const detail: MediaImageDetail = {};
    if (entry.width !== null) detail.width = entry.width;
    if (entry.height !== null) detail.height = entry.height;
    return Object.keys(detail).length > 0 ? detail : undefined;
  };
  return resolve;
}

/**
 * A resolver backed by the lean `mediaTargets` projection, for the admin preview. It mirrors
 *  manifestLinkResolver: a hash present in the projection builds the slug delivery path
 *  (`<base>/<slug>.<hash>.<ext>`); a miss returns undefined, so the render step marks the image
 *  broken rather than throwing. Pure over the projection, with no manifest and no config, so the
 *  edit page reaches it with the data it actually has. The base defaults to the engine's
 *  `/media`, and only the reproductions context changes it.
 */
export function manifestMediaResolver(
  targets: Record<string, { slug: string; ext: string; contentType: string }>,
  base: string = DEFAULT_MEDIA_BASE,
): MediaResolve {
  return (ref: MediaRef): string | undefined => {
    const entry = targets[ref.hash];
    if (!entry) return undefined;
    return publicPath(entry.slug, ref.hash, entry.ext, base);
  };
}
