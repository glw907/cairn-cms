import { readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { walk } from '../../../scripts/walk-files.mjs';

const LIB = join(import.meta.dirname, '../../lib');

/** The cairn.pub pages that answer. Request a page before adding it here. */
const PAGES = ['/', '/help'];

/** A cairn.pub address in the source, with its path. A subdomain is another site. */
const CAIRN_PUB = /(?<![\w.-])cairn\.pub((?:\/[\w./-]*)?)/g;

/** Finds every cairn.pub address in the package's TypeScript, since the command prints text from most of its folders. */
function readLinks(): { file: string; path: string }[] {
  return walk(LIB, (name) => name.endsWith('.ts')).flatMap((file) =>
    [...readFileSync(file, 'utf8').matchAll(CAIRN_PUB)].map(([, path]) => ({
      file: relative(LIB, file),
      path: path.replace(/\.$/, '') || '/',
    })),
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
