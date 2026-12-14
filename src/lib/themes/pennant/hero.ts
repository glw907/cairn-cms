// Pennant's article and its front page both open on the entry's image, so the rule for which image
// that is lives here once.

/**
 * The image an entry opens on: its resolved hero image, or a raw frontmatter `image.src` the
 * engine's projection leaves unresolved, since it resolves only a `media:` token. The raw fallback
 * takes an external `https://` URL or a root-relative path to a static file, and refuses a
 * protocol-relative `//` path.
 * @param data - the entry's composed data, or any value with its `heroImage` and `entry.frontmatter`
 * @returns the image's address and alt text, or `undefined` when the entry has none
 * @beta
 */
export function heroOf(data: {
  heroImage?: { url: string; alt: string };
  entry: { frontmatter: object };
}): { url: string; alt: string } | undefined {
  if (data.heroImage) return data.heroImage;
  // Only the concepts that declare an `image` field carry one; the `in` test narrows the union to them.
  const value: unknown = 'image' in data.entry.frontmatter ? data.entry.frontmatter.image : undefined;
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const field = value as { src?: unknown; alt?: unknown };
  if (typeof field.src !== 'string' || !/^(https?:\/\/|\/(?!\/))/.test(field.src)) return undefined;
  return { url: field.src, alt: typeof field.alt === 'string' ? field.alt : '' };
}
