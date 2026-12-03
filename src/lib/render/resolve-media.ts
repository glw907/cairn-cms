// cairn-cms: the media: reference resolve step, an mdast step in the render pipeline. It mirrors the
// cairn: link resolver in ./resolve-links.ts: it runs before remark-rehype, so the rewritten src
// passes through the sanitize floor exactly as any other image. The per-call resolver is read off
// the VFile (set by render), so the processor is still built once. A miss either marks the
// image broken (preview) or throws (build), decided by the injected resolver, which
// ../media/resolver.ts builds.
import { visit } from 'unist-util-visit';
import type { VFile } from 'vfile';
import { parseMediaToken } from '../content/media-reference.js';
import type { MediaImageDetail, MediaResolveWithDetail } from '../media/resolver.js';
import { markNodeBroken, type ResolvableNode } from './resolve-shared.js';

/** The VFile data key the renderer sets the per-call media resolver under. */
export const MEDIA_RESOLVE = 'mediaResolve';

// Merge a resolved MediaImageDetail onto the image node's hProperties: width/height whenever known.
// A no-op for an undefined or empty detail, the common case for a hand-rolled resolveMedia.
function applyImageDetail(node: ResolvableNode, detail: MediaImageDetail | undefined): void {
  if (!detail) return;
  const props: Record<string, unknown> = {};
  if (detail.width !== undefined) props.width = detail.width;
  if (detail.height !== undefined) props.height = detail.height;
  if (Object.keys(props).length === 0) return;
  node.data = node.data ?? {};
  node.data.hProperties = { ...node.data.hProperties, ...props };
}

/**
 * Resolve media: image nodes against the VFile's resolver. A non-media src and a malformed token
 *  pass through. A missing target is marked with the cairn-broken-media class (the resolver returns
 *  undefined) or, when the resolver throws, the error propagates and fails the build. When the
 *  resolver carries the imageDetail side channel (built-in createMediaResolver), the resolved image
 *  also gains intrinsic width/height when the manifest recorded them.
 */
export function remarkResolveMedia() {
  return (tree: unknown, file: VFile): void => {
    const resolve = file.data[MEDIA_RESOLVE] as MediaResolveWithDetail | undefined;
    if (!resolve) return;
    visit(tree as Parameters<typeof visit>[0], 'image', (node: ResolvableNode) => {
      const ref = parseMediaToken(node.url);
      if (!ref) return;
      const url = resolve(ref); // may throw (build backstop); propagates out of render
      if (url) {
        node.url = url;
        applyImageDetail(node, resolve.imageDetail?.(ref));
        return;
      }
      // Missing asset in the preview: mark it broken and neutralize the src, keeping the alt.
      markNodeBroken(node, 'cairn-broken-media', 'Missing media asset');
    });
  };
}
