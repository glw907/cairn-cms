import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const LIB = join(import.meta.dirname, '../../lib');

/** The folders whose text the `cairn` command prints, or writes into a new site. */
const PRINTED = ['cli', 'diagnostics', 'scaffold'];

/** The cairn.pub pages that answer. Request a page before adding it here. */
const PAGES = ['/', '/help'];

/** A cairn.pub address in the source, with its path. A subdomain is another site. */
const CAIRN_PUB = /(?<![\w.-])cairn\.pub((?:\/[\w./-]*)?)/g;

/** Finds every cairn.pub address in the printed folders. */
function readLinks(): { file: string; path: string }[] {
  return PRINTED.flatMap((folder) =>
    readdirSync(join(LIB, folder), { recursive: true, encoding: 'utf8' })
      .filter((name) => name.endsWith('.ts'))
      .flatMap((name) => {
        const file = join(folder, name);
        const source = readFileSync(join(LIB, file), 'utf8');
        return [...source.matchAll(CAIRN_PUB)].map(([, path]) => ({ file, path: path.replace(/\.$/, '') || '/' }));
      }),
  );
}

describe('the links the command prints', () => {
  it('every cairn.pub link the command prints is on the list of pages that exist', () => {
    const links = readLinks();
    // A new site's README links the home page, so an empty list means the scan is broken.
    expect(links).toContainEqual({ file: 'scaffold/owner.ts', path: '/' });
    expect(links.filter(({ path }) => !PAGES.includes(path))).toEqual([]);
  });
});
