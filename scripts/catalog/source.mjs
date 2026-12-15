// The digest that names a theme folder in the catalog. The publish run compares it with the
// `source` the index lists to decide whether a theme publishes, and a demo's marker carries it so
// a check can tell which build an address serves.
import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { walk } from '../walk-files.mjs';

/**
 * The digest of a theme folder: SHA-256 over each file's relative path and the digest of its
 * bytes, in path order. It changes when a file is added, removed, renamed, or edited, and not when
 * the folder is copied elsewhere or its files' times change.
 * @param {string} dir
 * @returns {{ source: string, hex: string }} `source` in Subresource Integrity form, and the same
 *   digest in hex, which names the folder's objects in the bucket
 */
export function sourceDigest(dir) {
  if (!statSync(dir).isDirectory()) throw new Error(`${dir} is not a folder`);
  const hash = createHash('sha256');
  const files = walk(dir, () => true).map((file) => path.relative(dir, file).split(path.sep).join('/'));
  for (const rel of files.sort()) {
    hash.update(`${rel}\0${createHash('sha256').update(readFileSync(path.join(dir, rel))).digest('hex')}\n`);
  }
  const bytes = hash.digest();
  return { source: `sha256-${bytes.toString('base64')}`, hex: bytes.toString('hex') };
}

/**
 * The marker a theme's demo pages carry: the theme's id and its folder's `source` digest, joined
 * by `@`. The catalog index lists both, so a reader can compare a demo with its entry.
 * @param {string} id the theme's id
 * @param {string} source the folder's digest in Subresource Integrity form
 * @returns {string}
 */
export function demoMarker(id, source) {
  return `${id}@${source}`;
}
