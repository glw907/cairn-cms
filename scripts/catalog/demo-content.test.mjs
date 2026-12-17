// The demo content: the pages and posts a catalog demo, the theme viewer, and every tool's made site
// show when they name no set of their own. These tests keep the showcase's trail demo out of it, keep
// its pages self-contained, and hold it to its design: each directive once, and a fixed list of
// routes. The checks are plain functions over markdown text and source text, so a test shows each
// one failing on a fixture as well as passing on the real content.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { walk } from '../walk-files.mjs';
import { DEMO_CONTENT_DIR } from '../lab/made-site.mjs';
import { repoRoot } from '../repo-root.mjs';

const ROOT = repoRoot(import.meta.url);

/** The showcase's content directory, whose trail demo the demo content must not repeat. */
const SHOWCASE_CONTENT_DIR = path.join(ROOT, 'examples', 'showcase', 'src', 'content');

/** The demo content's `src/content` directory. */
const DEMO_SRC_CONTENT = path.join(DEMO_CONTENT_DIR, 'src', 'content');

/**
 * The routes the demo content serves, each prerendered by a made site's build. The home page is
 * archive page one, so it covers the archive.
 */
const EXPECTED_DEMO_ROUTES = [
  '/',
  '/about',
  '/author',
  '/contact',
  '/posts/write-your-first-post',
  '/posts/add-a-page',
  '/posts/add-an-image',
  '/posts/link-to-another-page',
  '/posts/invite-an-editor',
  '/posts/restore-an-earlier-version',
  '/posts/every-element-on-this-site',
];

/**
 * The markdown files under a content directory, as paths relative to it.
 * @param {string} contentDir a `src/content` directory
 * @returns {string[]} relative paths, sorted
 */
function markdownFilesUnder(contentDir) {
  return walk(contentDir, (file) => file.endsWith('.md'))
    .map((file) => path.relative(contentDir, file).split(path.sep).join('/'))
    .sort();
}

/**
 * The image sources in a markdown file that point at another host: a markdown image, an HTML
 * `img`, or an `image.src` in the front matter whose address starts with `http(s):` or `//`.
 * @param {string} markdown a content file's text
 * @returns {string[]} each offending address
 */
function externalImageSources(markdown) {
  const found = [];
  for (const match of markdown.matchAll(/!\[[^\]]*\]\(\s*<?((?:https?:)?\/\/[^)\s>]+)/g)) found.push(match[1]);
  for (const match of markdown.matchAll(/<img\b[^>]*\bsrc=["']((?:https?:)?\/\/[^"']+)/gi)) found.push(match[1]);
  for (const match of markdown.matchAll(/^\s*src:\s*["']?((?:https?:)?\/\/\S+?)["']?\s*$/gm)) found.push(match[1]);
  return found;
}

/**
 * How many times each named directive opens in a markdown file, ignoring fenced code, where a
 * directive can only be shown and never runs.
 * @param {string} markdown a content file's text
 * @param {string[]} names the directive names to count
 * @returns {Map<string, number>} the count for each name
 */
function directiveCounts(markdown, names) {
  const counts = new Map(names.map((name) => [name, 0]));
  let fence = null;
  for (const line of markdown.split('\n')) {
    const marker = /^\s*(`{3,}|~{3,})/.exec(line)?.[1];
    if (marker) {
      if (fence === null) fence = marker[0];
      else if (marker[0] === fence) fence = null;
      continue;
    }
    if (fence !== null) continue;
    const opened = /^\s*:{2,}([a-z][a-z0-9-]*)/.exec(line)?.[1];
    if (opened && counts.has(opened)) counts.set(opened, (counts.get(opened) ?? 0) + 1);
  }
  return counts;
}

/**
 * The directive names a site's markdown can use: the engine's reserved built-ins, read from the
 * render registry's source, plus every block the stock vocabulary registers, read from its
 * `classes.json`. Reading source keeps the list from drifting when either one changes.
 * @returns {Promise<string[]>} the names, in source order
 */
async function engineDirectiveNames() {
  const registry = await readFile(path.join(ROOT, 'src', 'lib', 'render', 'registry.ts'), 'utf8');
  const reserved = /RESERVED_DIRECTIVE_NAMES\s*=\s*new Set\(\[([^\]]*)\]\)/.exec(registry)?.[1];
  const builtIns = [...(reserved ?? '').matchAll(/'([^']+)'/g)].map((m) => m[1]);
  const classes = await readFile(
    path.join(ROOT, 'src', 'lib', 'stock', 'directives', 'classes.json'),
    'utf8',
  );
  const registered = Object.keys(JSON.parse(classes));
  if (builtIns.length === 0 || registered.length === 0) {
    throw new Error('engineDirectiveNames: read no directive names from the registry or the vocabulary');
  }
  return [...registered, ...builtIns];
}

const showcaseContent = markdownFilesUnder(SHOWCASE_CONTENT_DIR);
const demoContent = markdownFilesUnder(DEMO_SRC_CONTENT);

test('the showcase keeps its fixtures', () => {
  assert.ok(showcaseContent.includes('pages/the-trail-crew.md'));
  assert.ok(showcaseContent.includes('fragments/trail-safety-notice.md'));
  assert.ok(showcaseContent.includes('posts/2026-04-05-the-reading-surface.md'));
  assert.ok(showcaseContent.filter((file) => file.startsWith('posts/')).length >= 14);
});

test('no showcase content is in the demo content', async () => {
  for (const file of showcaseContent) {
    if (!demoContent.includes(file)) continue;
    const theirs = await readFile(path.join(DEMO_SRC_CONTENT, file), 'utf8');
    const showcase = await readFile(path.join(SHOWCASE_CONTENT_DIR, file), 'utf8');
    assert.notEqual(theirs, showcase, `the demo content holds the showcase's text of ${file}`);
  }
  assert.ok(!demoContent.some((file) => file.includes('trail')), 'the demo content has a file named for the trail demo');
});

test('externalImageSources finds each way a page can load an image from another host', () => {
  const markdown = [
    '---',
    'image:',
    '  src: https://images.unsplash.com/photo-1?w=1200',
    '---',
    '![A path](https://images.unsplash.com/photo-2)',
    '<img src="//cdn.example.com/a.png" alt="">',
    '![Local](/images/starter-cairn.svg)',
  ].join('\n');
  assert.deepEqual(externalImageSources(markdown), [
    'https://images.unsplash.com/photo-2',
    '//cdn.example.com/a.png',
    'https://images.unsplash.com/photo-1?w=1200',
  ]);
});

test('no demo page links an image from another host', async () => {
  for (const file of demoContent) {
    const text = await readFile(path.join(DEMO_SRC_CONTENT, file), 'utf8');
    assert.deepEqual(externalImageSources(text), [], `${file} loads an image from another host`);
  }
});

test('every image a demo page references ships in the demo content', async () => {
  for (const file of demoContent) {
    const text = await readFile(path.join(DEMO_SRC_CONTENT, file), 'utf8');
    for (const [, src] of text.matchAll(/!\[[^\]]*\]\((\/[^)\s]+)\)/g)) {
      assert.ok(existsSync(path.join(DEMO_CONTENT_DIR, 'static', src)), `${file} references ${src}, which the demo content lacks`);
    }
  }
});

test('directiveCounts counts a directive where it runs and skips one shown in a code fence', () => {
  const markdown = [
    ':::cta{label="a" url="https://example.com"}',
    ':::',
    '```md',
    ':::cta{label="b" url="https://example.com"}',
    '```',
    '::::callout[T]{tone="note"}',
    '::::',
    '::include{fragment="x"}',
  ].join('\n');
  const counts = directiveCounts(markdown, ['cta', 'callout', 'include', 'faq']);
  assert.deepEqual([...counts], [['cta', 1], ['callout', 1], ['include', 1], ['faq', 0]]);
});

test('each directive in the engine list appears exactly once across the demo content', async () => {
  const names = await engineDirectiveNames();
  assert.ok(names.includes('figure') && names.includes('include') && names.includes('callout'));
  const totals = new Map(names.map((name) => [name, 0]));
  for (const file of demoContent) {
    const text = await readFile(path.join(DEMO_SRC_CONTENT, file), 'utf8');
    for (const [name, count] of directiveCounts(text, names)) totals.set(name, totals.get(name) + count);
  }
  for (const [name, count] of totals) assert.equal(count, 1, `the directive "${name}" appears ${count} times`);
});

test('the demo routes are the demo manifest\'s routes, and each has a content file', async () => {
  const manifest = JSON.parse(await readFile(path.join(DEMO_SRC_CONTENT, '.cairn', 'index.json'), 'utf8'));
  const routed = manifest.entries.filter((entry) => entry.concept !== 'fragments');
  assert.deepEqual(
    routed.map((entry) => entry.permalink).sort(),
    EXPECTED_DEMO_ROUTES.filter((route) => route !== '/').sort(),
  );
  const files = manifest.entries.map((entry) => `${entry.concept}/${entry.id}.md`).sort();
  assert.deepEqual(files, demoContent);
  assert.ok(routed.every((entry) => entry.draft === false));
});
