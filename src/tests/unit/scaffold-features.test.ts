// cairn-cms: what a site's `features` list does to the files cairn writes for it. No shipped feature
// adds a route yet, so these run on a sample table: a `tags` feature with one page that draws a theme
// view and one that draws none. An update here is the plan, its writes, and its report, without the
// install, which `cli-update.test.ts` covers.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { giveBackPage, formatGiveBack } from '../../lib/cli/site/give-back.js';
import { listPages } from '../../lib/cli/site/pages.js';
import { loadStockIndex, readStockIndex, writeStockIndex } from '../../lib/cli/site/stock-index.js';
import { takeOverPage } from '../../lib/cli/site/take-over.js';
import { applyFileChanges, formatFiles, planSiteFiles, type FileChange } from '../../lib/cli/site/update-files.js';
import { themePages } from '../../lib/scaffold/shell.js';
import { siteFiles } from '../../lib/scaffold/site-files.js';
import { readSiteRecord, type SiteRecord } from '../../lib/site/record.js';
import { buildManifestFromVite, cairnManifest } from '../../lib/vite/internal.js';
import { ADAPTER_PLAIN, fakeContext } from './_vite-plugin.js';

const TAGS_PAGE = 'src/routes/(site)/tags/+page.svelte';
const TAGS_LOAD = 'src/routes/(site)/tags/+page.server.ts';
const TAG_PAGE = 'src/routes/(site)/tags/[tag]/+page.svelte';

vi.mock('../../lib/scaffold/feature-shells.js', () => ({
  FEATURE_SHELLS: new Map<string, unknown>([
    [
      'src/routes/(site)/tags/+page.svelte',
      {
        feature: 'tags',
        view: 'TagList',
        build: ({ view, partImports, partsProp }: { view: string; partImports: string; partsProp: string }) =>
          `<script lang="ts">\n  import TagList from '${view}';\n${partImports}</script>\n\n<TagList${partsProp} />\n`,
      },
    ],
    ['src/routes/(site)/tags/+page.server.ts', { feature: 'tags', text: 'export const load = () => ({});\n' }],
    ['src/routes/(site)/tags/[tag]/+page.svelte', { feature: 'tags', text: '<h1>One tag</h1>\n' }],
  ]),
  FEATURE_VIEWS: new Map([['TagList', { feature: 'tags', parts: ['EntryRow'] }]]),
}));

const RECORD = JSON.parse(readFileSync(join(process.cwd(), 'examples/showcase/cairn-site.json'), 'utf8')) as SiteRecord;
const OFF: SiteRecord = { ...RECORD, theme: 'waymark', features: [] };
const ON: SiteRecord = { ...OFF, features: ['tags'] };
const COPY = 'src/theme/TagList.svelte';

let scratch: string;
let site: string;

/** Writes a file under the site folder, making its folders. */
function put(path: string, text: string, root = site): void {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), text);
}

const read = (path: string): string => readFileSync(join(site, path), 'utf8');
const exists = (path: string): boolean => existsSync(join(site, path));

/** Runs an update's file step for a record, and returns what its report says of the site's files. */
async function update(record: SiteRecord): Promise<string> {
  const index = await loadStockIndex(site, record, '1.0.0');
  const next = siteFiles(record, { takenOver: Object.keys(index.takenOver) });
  const plan = await planSiteFiles({ root: site, record, index, next, from: '1.0.0', to: '1.0.0' });
  const changed: FileChange[] = [];
  await applyFileChanges(site, plan, changed, { saved: new Map(), written: new Map() });
  await writeStockIndex(site, { ...index, files: plan.files });
  return formatFiles({ changed, kept: plan.kept, diffs: plan.diffs });
}

/** Takes the sample view over from a package that ships it. */
async function takeOverTagList(): Promise<void> {
  const root = join(scratch, 'package');
  put('src/lib/themes/waymark/TagList.svelte', '<p>Every tag</p>\n', root);
  put('package.json', JSON.stringify({ name: '@glw907/cairn-cms', exports: {} }), root);
  const result = await takeOverPage(site, ON, 'TagList', { root, version: '1.0.0' });
  expect(result.ok).toBe(true);
}

beforeEach(async () => {
  scratch = mkdtempSync(join(process.env.TMPDIR ?? tmpdir(), 'cairn-features-'));
  site = join(scratch, 'site');
  mkdirSync(site);
  // A site's first index comes with its first files, as setup writes them.
  await writeStockIndex(site, { ...(await loadStockIndex(site, OFF, '1.0.0')), files: {} });
  await update(OFF);
});

afterEach(() => {
  rmSync(scratch, { recursive: true, force: true });
});

describe('a feature the site turns on or off', () => {
  it('a shell of a feature that is off is not written', async () => {
    expect(siteFiles(OFF).some((file) => file.feature !== undefined)).toBe(false);
    for (const path of [TAGS_PAGE, TAGS_LOAD, TAG_PAGE]) expect(exists(path)).toBe(false);

    const report = await update(ON);
    expect(report).toBe(`Added:\n  ${TAGS_PAGE}\n  ${TAGS_LOAD}\n  ${TAG_PAGE}\n`);
    expect(siteFiles(ON).filter((file) => file.feature === 'tags').map((file) => file.path)).toEqual([TAGS_PAGE, TAGS_LOAD, TAG_PAGE]);
    expect(read(TAGS_PAGE)).toContain("import TagList from '@glw907/cairn-cms/themes/waymark/TagList.svelte';");
  });

  it('turning a feature off deletes its shells and keeps an edited one', async () => {
    await update(ON);
    put(TAG_PAGE, '<h1>My own heading</h1>\n');

    const report = await update(OFF);
    expect(report).toBe(
      [
        `Deleted, because the site no longer uses them:\n  ${TAGS_PAGE}\n  ${TAGS_LOAD}\n`,
        `Not changed:\n  ${TAG_PAGE} (the site no longer uses it; kept because it was edited)\n`,
      ].join('\n'),
    );
    expect(exists(TAGS_PAGE) || exists(TAGS_LOAD)).toBe(false);
    expect(read(TAG_PAGE)).toBe('<h1>My own heading</h1>\n');
  });

  it('an untouched file beside an edited one stays with it', async () => {
    await update(ON);
    put(TAGS_PAGE, '<h1>My own list</h1>\n');
    const report = await update(OFF);
    expect(report).toContain(`  ${TAGS_LOAD} (the site no longer uses it; kept because +page.svelte beside it was edited)\n`);
    expect(exists(TAGS_LOAD)).toBe(true);
    expect(exists(TAG_PAGE)).toBe(false);
  });

  it('a view of a feature that is off is not offered for take-over', async () => {
    const names = (record: SiteRecord) => themePages(record).map((page) => page.name);
    expect(names(ON)).toContain('TagList');
    expect(names(OFF)).not.toContain('TagList');
    expect(themePages(ON).find((page) => page.name === 'EntryRow')?.routes).toContain(TAGS_PAGE);
    expect(themePages(OFF).find((page) => page.name === 'EntryRow')?.routes).not.toContain(TAGS_PAGE);

    expect((await listPages(site, OFF, '1.0.0')).pages.map((page) => page.name)).not.toContain('TagList');
    await expect(takeOverPage(site, OFF, 'TagList', { root: scratch, version: '1.0.0' })).rejects.toThrow(
      /^TagList belongs to the tags feature, which is off for this site/,
    );
  });

  it('a record with an unknown feature is refused', () => {
    put('cairn-site.json', JSON.stringify({ ...OFF, features: ['search', 'contact', 'tags'] }));
    expect(readSiteRecord(site)).toHaveProperty('record');
    put('cairn-site.json', JSON.stringify({ ...OFF, features: ['comments'] }));
    expect(readSiteRecord(site)).toMatchObject({ problem: 'cairn-site.json: features.0 must be equal to one of the allowed values' });
  });

  it('a taken-over view of a feature turned off stays, is reported, and the next site command still runs', async () => {
    await update(ON);
    await takeOverTagList();
    put(COPY, '<p>My tags</p>\n');
    expect(read(TAGS_PAGE)).toContain('#theme/TagList.svelte');

    const report = await update(OFF);
    expect(report).toContain(`  ${TAGS_PAGE}\n  ${TAGS_LOAD}\n  ${TAG_PAGE}\n`);
    expect(report).toContain(`Not changed:\n  ${COPY} (your copy of TagList; no page uses it while the tags feature is off)\n`);
    expect(exists(TAGS_PAGE)).toBe(false);
    expect(read(COPY)).toBe('<p>My tags</p>\n');

    expect((await listPages(site, OFF, '1.0.0')).files.every((file) => file.state === 'stock')).toBe(true);
    expect(await update(OFF)).toBe('');
    // The copy is drawn again once the feature is back on.
    await update(ON);
    expect(read(TAGS_PAGE)).toContain('#theme/TagList.svelte');
  });

  it('a taken-over view of a feature that is off can be given back', async () => {
    await update(ON);
    await takeOverTagList();
    await update(OFF);
    const text = formatGiveBack(await giveBackPage(site, OFF, 'TagList', '1.0.0'));
    expect(text).toContain('Gave back TagList. No page uses it while the tags feature is off.\n\nDeleted:\n');
    expect(exists(COPY)).toBe(false);
    expect((await readStockIndex(site))?.takenOver).toEqual({});
  });

  it('giving a copy back before the update deletes the routes that import it, under a true heading', async () => {
    await update(ON);
    await takeOverTagList();
    const text = formatGiveBack(await giveBackPage(site, OFF, 'TagList', '1.0.0'));
    expect(text).toContain(`Also deleted, because the site no longer uses them:\n  ${TAGS_PAGE}\n  ${TAGS_LOAD}\n`);
  });
});

describe('the address of a feature', () => {
  it('a route file the owner already has keeps that feature from writing there, and is named', async () => {
    const mine = 'src/routes/tags/+page.svelte';
    put(mine, '<h1>Mine</h1>\n');
    const report = await update(ON);
    expect(report).toContain(`Not changed:\n  ${mine} (this file answers /tags, so the tags feature's files for /tags were not written)\n`);
    expect(exists(TAGS_PAGE) || exists(TAGS_LOAD)).toBe(false);
    expect(read(mine)).toBe('<h1>Mine</h1>\n');
    // The feature's other address is free.
    expect(exists(TAG_PAGE)).toBe(true);
    // A later run says the same, and still writes nothing there.
    expect(await update(ON)).toBe(report.slice(report.indexOf('Not changed:')));
  });

  it('matches an address through a parameter of another name, and a file at the path itself', async () => {
    const named = 'src/routes/tags/[name]/+page.ts';
    put(named, 'export const load = () => ({});\n');
    put(TAGS_LOAD, '// Mine\n');
    const report = await update(ON);
    expect(report).toContain(`  ${TAGS_LOAD} (this file answers /tags,`);
    expect(report).toContain(`  ${named} (this file answers /tags/[tag],`);
    for (const path of [TAGS_PAGE, TAG_PAGE]) expect(exists(path)).toBe(false);
  });

  it('writes a route again once every file of it is gone', async () => {
    await update(ON);
    for (const path of [TAGS_PAGE, TAGS_LOAD]) rmSync(join(site, path));
    expect(await update(ON)).toBe(`Added:\n  ${TAGS_PAGE}\n  ${TAGS_LOAD}\n`);
  });

  it('a feature that is on with no route fails the build and names cairn update', async () => {
    // Under the worktree, so the site's config module resolves the engine.
    const dir = mkdtempSync(join(process.cwd(), '.cairn-features-test-'));
    try {
      const opts = { configModule: '/src/lib/cairn.config.ts' };
      const arm = JSON.stringify(join(process.cwd(), 'src/lib/vite/index.ts'));
      put('package.json', '{ "name": "features-test", "type": "module" }\n', dir);
      put('vite.config.ts', `import { cairnManifest } from ${arm};\nexport default { plugins: [cairnManifest(${JSON.stringify(opts)})] };\n`, dir);
      put('src/lib/cairn.config.ts', ADAPTER_PLAIN, dir);
      put('src/content/.cairn/index.json', (await buildManifestFromVite(opts, dir)).manifest, dir);
      const plugin = cairnManifest(opts);
      (plugin.configResolved as (config: { root: string }) => void)({ root: dir });
      const build = async (record: SiteRecord): Promise<string> => {
        put('cairn-site.json', JSON.stringify(record), dir);
        const start = plugin.buildStart as unknown as (this: unknown) => unknown;
        return Promise.resolve(start.call(fakeContext())).then(() => 'built', (err: Error) => err.message);
      };

      expect(await build(OFF)).toBe('built');
      // A feature that adds no route has none to miss.
      expect(await build({ ...OFF, features: ['search'] })).toBe('built');
      expect(await build(ON)).toMatch(/^cairn-site\.json turns on the tags feature, but the site has no route at \/tags\..*npx cairn update/);
      // The owner's own routes count, wherever they sit.
      put('src/routes/tags/+page.svelte', '<h1>Mine</h1>\n', dir);
      expect(await build(ON)).toMatch(/no route at \/tags\/\[tag\]\./);
      put('src/routes/tags/[name]/+server.ts', 'export const GET = () => new Response();\n', dir);
      expect(await build(ON)).toBe('built');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
