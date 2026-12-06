import { getContext } from 'svelte';
import { DEFAULT_MEDIA_BASE, publicPath } from '../media/naming.js';
import type { MediaLibraryEntry } from '../media/library-entry.js';
import { MEDIA_BASE_CONTEXT_KEY } from './media-base-context.js';

/** What a media surface reads once: the delivery base and the function that addresses an asset under it. */
export interface MediaUrl {
  /** The delivery base the mounting context injected, or the `/media` default. */
  readonly base: string;
  /** The asset's public path under {@link MediaUrl.base}. */
  url(asset: Pick<MediaLibraryEntry, 'slug' | 'hash' | 'ext'>): string;
}

/**
 * Reads the media-base context once and returns the base with a function that addresses an asset under
 * it. Call it during component initialization, since it reads Svelte context. Only the reproductions
 * module provides the key; every other mount resolves to the default `publicPath` already carries.
 */
export function useMediaUrl(): MediaUrl {
  const base = getContext<string | undefined>(MEDIA_BASE_CONTEXT_KEY) ?? DEFAULT_MEDIA_BASE;
  return { base, url: (asset) => publicPath(asset.slug, asset.hash, asset.ext, base) };
}
