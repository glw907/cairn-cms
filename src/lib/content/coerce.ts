// cairn-cms: a scalar-or-array frontmatter value coerced to a string list. A closed taxonomy
// field and an open multiselect form value both read a stored value the same way, so one shared
// coercer keeps the decode paths from drifting apart. A lone `topics: svelte` reads as `['svelte']`
// rather than dropping, which the tag-usage index relies on for its delete-safety gate.

/**
 * Coerce a raw multi-valued frontmatter value to a string array. An array maps each element to a
 *  string; a non-empty scalar becomes a one-element array; anything else (absent, empty string)
 *  yields none.
 */
export function coerceStringList(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String);
  if (typeof value === 'string' && value.trim() !== '') return [value.trim()];
  return [];
}
