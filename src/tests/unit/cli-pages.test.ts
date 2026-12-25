// cairn-cms: `cairn pages` and the stock index it reads, run in process against a site folder the
// test writes from the installed `siteFiles`. The two-version copies in `site-copies.test.ts` cover
// an installed site; these cover the index's rules: the first index, a hash that differs, CRLF, and
// an index its schema refuses.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { Ajv2020 } from 'ajv/dist/2020.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { runCli } from '../../lib/cli/frame.js';
import { listPages } from '../../lib/cli/site/pages.js';
import { hashText, loadStockIndex } from '../../lib/cli/site/stock-index.js';
import { CairnError } from '../../lib/diagnostics/error.js';
import { siteFiles } from '../../lib/scaffold/site-files.js';
import type { SiteRecord } from '../../lib/site/record.js';

const ROOT = process.cwd();
const RECORD_TEXT = readFileSync(join(ROOT, 'examples/showcase/cairn-site.json'), 'utf8');
const RECORD = JSON.parse(RECORD_TEXT) as SiteRecord;
const ENGINE = '9.9.9-test';
const HOME_SHELL = 'src/routes/(site)/+page.svelte';
const ROBOTS_SHELL = 'src/routes/robots.txt/+server.ts';

const validatePages = new Ajv2020({ strict: false }).compile(
  JSON.parse(readFileSync(join(ROOT, 'schema/cairn-pages.schema.json'), 'utf8')),
);

/** Every shell and generated file the installed version writes for the record. */
const WRITTEN = siteFiles(RECORD).filter((file) => file.kind !== 'owner') as { path: string; kind: 'shell' | 'generated'; text: string }[];

let site: string;

/** Writes a file under the test's site folder, making its folders. */
function put(path: string, text: string): void {
  mkdirSync(dirname(join(site, path)), { recursive: true });
  writeFileSync(join(site, path), text);
}

beforeEach(() => {
  site = mkdtempSync(join(process.env.TMPDIR ?? tmpdir(), 'cairn-pages-'));
  put('cairn-site.json', RECORD_TEXT);
  for (const file of WRITTEN) put(file.path, file.text);
});

afterEach(() => {
  vi.restoreAllMocks();
  rmSync(site, { recursive: true, force: true });
});

/** The state `listPages` gives one file. */
async function stateOf(path: string): Promise<string | undefined> {
  const report = await listPages(site, RECORD, ENGINE);
  return report.files.find((file) => file.path === path)?.state;
}

describe('the stock index', () => {
  it('builds the first index from the installed siteFiles', async () => {
    const index = await loadStockIndex(site, RECORD, ENGINE);
    expect(index.engine).toBe(ENGINE);
    expect(index.takenOver).toEqual({});
    expect(Object.keys(index.files)).toEqual(WRITTEN.map((file) => file.path));
    for (const file of WRITTEN) {
      expect(index.files[file.path], file.path).toEqual({ kind: file.kind, sha256: hashText(file.text) });
    }
    const report = await listPages(site, RECORD, ENGINE);
    expect(report.files.map((file) => file.state)).toEqual(WRITTEN.map(() => 'stock'));
  });

  it('with no index, a shell that differs from the installed siteFiles text reads as edited', async () => {
    put(HOME_SHELL, `${WRITTEN.find((file) => file.path === HOME_SHELL)?.text}<!-- the owner's line -->\n`);
    rmSync(join(site, ROBOTS_SHELL));
    expect(await stateOf(HOME_SHELL)).toBe('edited');
    expect(await stateOf(ROBOTS_SHELL)).toBe('missing');
    expect(await stateOf('vite.config.ts')).toBe('stock');
  });

  it('reads a file whose hash differs from its index entry as edited', async () => {
    const first = await loadStockIndex(site, RECORD, ENGINE);
    // The index says cairn wrote other text at the robots shell than the site holds, as after an
    // update that cairn wrote and the owner then edited back.
    const files = { ...first.files, [ROBOTS_SHELL]: { kind: 'shell', sha256: hashText('// another text\n') } };
    put('.cairn-stock/index.json', JSON.stringify({ ...first, files }));
    expect(await stateOf(ROBOTS_SHELL)).toBe('edited');
    expect(await stateOf(HOME_SHELL)).toBe('stock');
  });

  it('hashes CRLF text as its LF form', async () => {
    expect(hashText('a\r\nb\r\n')).toBe(hashText('a\nb\n'));
    expect(hashText('a\nb\n')).not.toBe(hashText('a\nb'));
    const text = WRITTEN.find((file) => file.path === HOME_SHELL)?.text ?? '';
    put(HOME_SHELL, text.replace(/\n/g, '\r\n'));
    expect(await stateOf(HOME_SHELL)).toBe('stock');
  });

  it('refuses an index its schema rejects with site.index-unreadable', async () => {
    const first = await loadStockIndex(site, RECORD, ENGINE);
    for (const text of ['{ not json', JSON.stringify({ engine: ENGINE, files: first.files }), JSON.stringify({ ...first, extra: 1 })]) {
      put('.cairn-stock/index.json', text);
      const failure = await loadStockIndex(site, RECORD, ENGINE).catch((err: unknown) => err);
      expect(failure, text).toBeInstanceOf(CairnError);
      expect((failure as CairnError).conditionId).toBe('site.index-unreadable');
    }
    const entry = { copy: 'src/theme/Nope.svelte', module: 'themes/waymark/Nope.svelte', engine: ENGINE, pristine: '.cairn-stock/src/theme/Nope.svelte' };
    put('.cairn-stock/index.json', JSON.stringify({ ...first, takenOver: { Nope: entry } }));
    const unknown = await listPages(site, RECORD, ENGINE).catch((err: unknown) => err);
    expect((unknown as CairnError).conditionId).toBe('site.index-unreadable');
    expect((unknown as CairnError).message).toMatch(/records Nope as taken over, which the waymark theme doesn't offer/);
    put('.cairn-stock/index.json', JSON.stringify({ engine: ENGINE, files: first.files }));
    vi.spyOn(process, 'cwd').mockReturnValue(site);
    const run = await runCli(['pages']);
    expect(run.exitCode).toBe(1);
    expect(run.stderr).toMatch(/^\.cairn-stock\/index\.json doesn't match its schema at the top level: .*git restore --source=HEAD --staged --worktree \.cairn-stock`/);
  });

  it("refuses an index whose copy or pristine path is not its page's own, with site.index-unreadable", async () => {
    const first = await loadStockIndex(site, RECORD, ENGINE);
    const own = { copy: 'src/theme/Home.svelte', module: 'themes/waymark/Home.svelte', engine: ENGINE, pristine: '.cairn-stock/src/theme/Home.svelte' };
    put('.cairn-stock/index.json', JSON.stringify({ ...first, takenOver: { Home: own } }));
    expect((await loadStockIndex(site, RECORD, ENGINE)).takenOver.Home).toEqual(own);
    for (const [key, path] of [
      ['copy', '../outside.svelte'],
      ['copy', 'src/theme/Archive.svelte'],
      ['pristine', '.cairn-stock/src/theme/Archive.svelte'],
      ['pristine', own.copy],
    ] as const) {
      put('.cairn-stock/index.json', JSON.stringify({ ...first, takenOver: { Home: { ...own, [key]: path } } }));
      const failure = await listPages(site, RECORD, ENGINE).catch((err: unknown) => err);
      expect(failure, path).toBeInstanceOf(CairnError);
      expect((failure as CairnError).conditionId).toBe('site.index-unreadable');
      expect((failure as CairnError).message).toContain(`gives ${path} as the ${key} path of Home, which belongs at ${own[key]}`);
    }
  });
});

describe('cairn pages', () => {
  it('pages writes no index', async () => {
    vi.spyOn(process, 'cwd').mockReturnValue(site);
    const run = await runCli(['pages', '--json']);
    expect(run.exitCode).toBe(0);
    expect(validatePages(run.json), JSON.stringify(validatePages.errors)).toBe(true);
    expect(existsSync(join(site, '.cairn-stock'))).toBe(false);
    expect((await runCli(['pages'])).exitCode).toBe(0);
    expect(existsSync(join(site, '.cairn-stock'))).toBe(false);
  });

  it('lists every view and part, and every shell and generated file, from a taken-over index', async () => {
    const takenOver = ['Home', 'EntryRow'];
    const files = Object.fromEntries(
      siteFiles(RECORD, { takenOver })
        .filter((file) => file.kind !== 'owner')
        .map((file) => {
          put(file.path, file.text ?? '');
          return [file.path, { kind: file.kind, sha256: hashText(file.text ?? '') }];
        }),
    );
    const entry = (name: string) => ({
      copy: `src/theme/${name}.svelte`,
      module: `themes/waymark/${name}.svelte`,
      engine: ENGINE,
      pristine: `.cairn-stock/src/theme/${name}.svelte`,
    });
    put('.cairn-stock/index.json', JSON.stringify({ engine: ENGINE, files, takenOver: { Home: entry('Home'), EntryRow: entry('EntryRow') } }));
    const report = await listPages(site, RECORD, ENGINE);
    expect(validatePages(report), JSON.stringify(validatePages.errors)).toBe(true);
    expect(report.pages.map((page) => `${page.name} ${page.kind} ${page.state}`)).toEqual([
      'Home view taken-over',
      'ArticleView view stock',
      'Archive view stock',
      'Layout view stock',
      'Error view stock',
      'EntryRow part taken-over',
      'SiteHeader part stock',
      'SiteFooter part stock',
    ]);
    expect(report.pages.find((page) => page.name === 'EntryRow')?.routes).toHaveLength(4);
    expect(report.pages[0]?.copy).toBe('src/theme/Home.svelte');
    const states = new Map(report.files.map((file) => [file.path, file.state]));
    expect(states.get(HOME_SHELL)).toBe('taken-over');
    expect(states.get('src/routes/(site)/[...path]/+page.svelte')).toBe('taken-over');
    expect(states.get('src/routes/(site)/+layout.svelte')).toBe('stock');
    expect(states.get(ROBOTS_SHELL)).toBe('stock');
  });

  it('prints each page and file with its state', async () => {
    vi.spyOn(process, 'cwd').mockReturnValue(site);
    const run = await runCli(['pages']);
    expect(run.exitCode).toBe(0);
    expect(run.stdout).toMatch(/^Pages and parts of the waymark theme, cairn \S+:\n {2}Home {9}view  stock\n/);
    expect(run.stdout).toContain(`  stock       shell      ${HOME_SHELL}\n`);
    expect(run.stdout).toContain('  stock       generated  vite.config.ts\n');
  });

  it('names a missing record with config.site-record-invalid', async () => {
    rmSync(join(site, 'cairn-site.json'));
    vi.spyOn(process, 'cwd').mockReturnValue(site);
    const run = await runCli(['pages']);
    expect(run.exitCode).toBe(1);
    expect(run.stderr).toMatch(/^No cairn-site\.json in /);
  });
});
