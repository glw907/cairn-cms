// Makes a copy of the showcase's source outside the repository, for the Playwright web servers that
// serve something other than the showcase itself. The third and fourth servers switch their copies to
// Pennant and Survey with `write-site.mjs --theme`, so the showcase never changes theme; the second
// serves its copy as an empty site. Each copy builds and serves in its own folder, so it keeps its own local
// state and Vite lock.
//
//   node e2e/pennant-copy.mjs <dir>
//
// Any tree already at <dir> is replaced, so a run never builds over a stale copy. The copy's
// node_modules is a link to the showcase's, so the engine and daisyUI resolve to the working build
// without a second install.
import { cpSync, rmSync, symlinkSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const showcase = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** The showcase's top-level entries a copy leaves out: installs, build outputs, caches, and tests. */
const SKIPPED = new Set([
  'node_modules',
  '.svelte-kit',
  '.cairn',
  '.cloudflare',
  '.claude',
  'e2e',
  'test-results',
  'playwright-report',
  'blob-report',
]);

const dir = process.argv[2];
if (!dir) {
  console.error('usage: pennant-copy.mjs <dir>');
  process.exit(2);
}
const target = path.resolve(dir);
if (target === showcase || showcase.startsWith(target + path.sep)) {
  console.error(`pennant-copy: refusing to replace ${target}, which holds the showcase`);
  process.exit(2);
}

rmSync(target, { recursive: true, force: true });
cpSync(showcase, target, {
  recursive: true,
  filter: (source) => {
    const rel = path.relative(showcase, source);
    return rel === '' || !SKIPPED.has(rel.split(path.sep)[0]);
  },
});
symlinkSync(path.join(showcase, 'node_modules'), path.join(target, 'node_modules'), 'dir');
