// cairn-cms: how the checks read a package.json `exports` map. A key or target may hold one `*`,
// which stands for any non-empty tail, as Node's subpath patterns do. Every check that matches a
// wildcard key or target reads it through `matchPattern`, so one rule decides what a pattern covers.

/**
 * The tail a pattern's `*` stands for in a path, or null when the path doesn't match. A pattern
 * with no `*` matches only itself, with an empty tail.
 * @param {string} pattern a key or target, such as `./stock/*` or `dist/stock/*.d.ts`
 * @param {string} path the path to test
 * @returns {string | null}
 */
export function matchPattern(pattern, path) {
  const [before, after] = pattern.split('*');
  if (after === undefined) return pattern === path ? '' : null;
  if (path.length <= before.length + after.length || !path.startsWith(before) || !path.endsWith(after)) return null;
  return path.slice(before.length, path.length - after.length);
}

/**
 * Every string leaf of an `exports` value, however deeply its conditions nest.
 * @param {unknown} value an `exports` subtree
 * @returns {string[]}
 */
export function exportLeaves(value) {
  if (typeof value === 'string') return [value];
  if (value && typeof value === 'object') return Object.values(value).flatMap(exportLeaves);
  return [];
}
