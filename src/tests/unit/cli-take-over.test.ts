// cairn-cms: `cairn take-over`, `cairn give-back`, and `cairn changes`, run in process against a site folder the test
// writes from the installed `siteFiles`. These cover the refusals, each with the site left byte for
// byte as it was, the import rewrite over both themes, and the index each command saves. An installed site that
// type-checks and builds with its copy is `site-copies.test.ts`.
import { execFileSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { runCli } from '../../lib/cli/frame.js';
import { pageChanges } from '../../lib/cli/site/changes.js';
import { giveBackPage } from '../../lib/cli/site/give-back.js';
import { listPages } from '../../lib/cli/site/pages.js';
import { hashText, loadStockIndex, writeStockIndex } from '../../lib/cli/site/stock-index.js';
import { readStockSource } from '../../lib/cli/site/stock-source.js';
import { takeOverPage } from '../../lib/cli/site/take-over.js';
import { CairnError } from '../../lib/diagnostics/error.js';
import { shellFor, themePages } from '../../lib/scaffold/shell.js';
import { siteFiles } from '../../lib/scaffold/site-files.js';
import type { SiteRecord } from '../../lib/site/record.js';

// The real module, watched, so that one test can fail the last write and lock a file.
vi.mock('../../lib/cli/site/stock-index.js', { spy: true });

const ROOT = process.cwd();
const RECORD_TEXT = readFileSync(join(ROOT, 'examples/showcase/cairn-site.json'), 'utf8');
const RECORD = JSON.parse(RECORD_TEXT) as SiteRecord;
const INSTALLED = { root: ROOT, version: '9.9.9-test' };
const HOME_SHELL = 'src/routes/(site)/+page.svelte';
const ENTRY_SHELL = 'src/routes/(site)/[...path]/+page.svelte';
const PREVIEW_SHELL = 'src/routes/(site)/preview/[token]/+page.svelte';
const LAYOUT_SHELL = 'src/routes/(site)/+layout.svelte';
const HOME_COPY = 'src/theme/Home.svelte';

let scratch: string;
let site: string;

/** Writes a file under the test's site folder, making its folders. */
function put(path: string, text: string): void {
  mkdirSync(dirname(join(site, path)), { recursive: true });
  writeFileSync(join(site, path), text);
}

/** A file of the site, as text. */
function read(path: string): string {
  return readFileSync(join(site, path), 'utf8');
}

/** Every file of the site with its text, to compare a refused run's site with the site before it. */
function snapshot(): Record<string, string> {
  const files = readdirSync(site, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile());
  return Object.fromEntries(files.map((entry) => [join(entry.parentPath, entry.name), readFileSync(join(entry.parentPath, entry.name), 'utf8')]));
}

/** Runs a command that must refuse, and checks its condition and that it wrote nothing. */
async function refuses(run: () => Promise<unknown>, conditionId: string): Promise<CairnError> {
  const before = snapshot();
  const failure = await run().catch((err: unknown) => err);
  expect(failure).toBeInstanceOf(CairnError);
  expect((failure as CairnError).conditionId).toBe(conditionId);
  expect(snapshot()).toEqual(before);
  return failure as CairnError;
}

/** A take-over that must refuse. */
function refusal(name: string, conditionId: string, installed = INSTALLED): Promise<CairnError> {
  return refuses(() => takeOverPage(site, RECORD, name, installed), conditionId);
}

beforeEach(() => {
  scratch = mkdtempSync(join(process.env.TMPDIR ?? tmpdir(), 'cairn-take-over-'));
  site = join(scratch, 'site');
  put('cairn-site.json', RECORD_TEXT);
  for (const file of siteFiles(RECORD)) if (file.kind !== 'owner') put(file.path, file.text);
});

afterEach(() => {
  vi.restoreAllMocks();
  rmSync(scratch, { recursive: true, force: true });
});

describe('the refusals of cairn take-over', () => {
  it('refuses a name cairn pages does not list with site.unknown-page', async () => {
    expect((await refusal('home', 'site.unknown-page')).message).toMatch(
      /^The waymark theme has no page or part named home\. It has Home, ArticleView, .*SiteFooter\. Run the command again with a name the theme offers\./,
    );
    await refusal('constructor', 'site.unknown-page');
    await refusal('../Home', 'site.unknown-page');
  });

  it('refuses a page already taken over with site.page-taken-over', async () => {
    await takeOverPage(site, RECORD, 'Home', INSTALLED);
    expect((await refusal('Home', 'site.page-taken-over')).message).toContain(HOME_COPY);
  });

  it('refuses an import no export publishes with site.import-unpublished and writes nothing', async () => {
    const root = join(scratch, 'package');
    for (const path of ['package.json', 'src/lib/themes/waymark']) cpSync(join(ROOT, path), join(root, path), { recursive: true });
    const view = join(root, 'src/lib/themes/waymark/Home.svelte');
    const source = readFileSync(view, 'utf8');
    for (const path of ['../../log/index.js', '../../../../outside.js']) {
      writeFileSync(view, source.replace('../../stock/date.js', path));
      const failure = await refusal('Home', 'site.import-unpublished', { root, version: INSTALLED.version });
      expect(failure.message).toContain(`themes/waymark/Home.svelte imports ${path}, and @glw907/cairn-cms publishes no path`);
    }
  });

  it('refuses an edited shell with site.shell-edited and writes nothing', async () => {
    put(PREVIEW_SHELL, `${read(PREVIEW_SHELL)}<!-- the owner's line -->\n`);
    expect((await refusal('ArticleView', 'site.shell-edited')).message).toContain(`\n  ${PREVIEW_SHELL} (edited)\nRestore each file`);
    rmSync(join(site, ENTRY_SHELL));
    expect((await refusal('ArticleView', 'site.shell-edited')).message).toContain(
      `\n  ${ENTRY_SHELL} (missing)\n  ${PREVIEW_SHELL} (edited)\n`,
    );
    // The index decides what an edit is: here it says cairn wrote other text than the site holds.
    const first = await loadStockIndex(site, RECORD, INSTALLED.version);
    const files = { ...first.files, [HOME_SHELL]: { kind: 'shell', sha256: hashText('another text\n') } };
    put('.cairn-stock/index.json', JSON.stringify({ ...first, files }));
    await refusal('Home', 'site.shell-edited');
  });

  it('refuses an occupied copy path with site.path-taken and writes nothing', async () => {
    put(HOME_COPY, "<p>The owner's own component</p>\n");
    expect((await refusal('Home', 'site.path-taken')).message).toContain(HOME_COPY);
    rmSync(join(site, HOME_COPY));
    symlinkSync(join(site, 'nowhere.svelte'), join(site, HOME_COPY));
    await refusal('Home', 'site.path-taken');
  });
});

/** Checks that a copy of each view and part of `theme` differs from its source in relative imports alone. */
async function expectOnlyImportsRewritten(theme: string): Promise<void> {
  for (const { name } of themePages({ theme })) {
    const module = `themes/${theme}/${name}.svelte`;
    const source = readFileSync(join(ROOT, 'src/lib', module), 'utf8').split('\n');
    const copied = (await readStockSource(ROOT, module)).split('\n');
    expect(copied, module).toHaveLength(source.length);
    copied.forEach((line, at) => {
      if (!/from '\.\.?\//.test(source[at])) return expect(line, module).toBe(source[at]);
      expect(line, module).toMatch(/from '@glw907\/cairn-cms\//);
      return expect(line.replace(/'.*'/, ''), module).toBe(source[at].replace(/'.*'/, ''));
    });
  }
}

describe('cairn take-over', () => {
  it('rewrites every relative import of each view and part of both themes, and nothing else', async () => {
    for (const theme of ['waymark', 'pennant']) await expectOnlyImportsRewritten(theme);
  });

  it("rewrites every relative import of each of Survey's views and parts, and nothing else", async () => {
    await expectOnlyImportsRewritten('survey');
  });

  it('rewrites a re-export, a call, and a type import, and leaves a comment and a string alone', async () => {
    const root = join(scratch, 'package');
    mkdirSync(join(root, 'src/lib/themes/waymark'), { recursive: true });
    cpSync(join(ROOT, 'package.json'), join(root, 'package.json'));
    const source = (date: string, home: string): string => `<!-- import './Kept.svelte' -->
<script module lang="ts">
  export { formatDate } from "${date}";
</script>
<script lang="ts">
  // import x from './Kept.svelte';
  const kept = "from './Kept.svelte'";
  type Data = import('${home}').HomeData;
  const load = () => import('${date}');
</script>
{#await import('${home}') then home}{kept}{/await}
`;
    writeFileSync(join(root, 'src/lib/themes/waymark/Odd.svelte'), source('../../stock/date.js', '../../stock/home.ts'));
    expect(await readStockSource(root, 'themes/waymark/Odd.svelte')).toBe(
      source('@glw907/cairn-cms/stock/date', '@glw907/cairn-cms/stock/home'),
    );
  });

  it('saves the index with each shell it rewrote, and keeps the pages taken over before', async () => {
    vi.spyOn(process, 'cwd').mockReturnValue(site);
    const run = await runCli(['take-over', 'Home']);
    expect(run.exitCode, run.stderr).toBe(0);
    expect(run.stdout).toMatch(/^Took over Home\. Edit the site's copy at src\/theme\/Home\.svelte\.\n/);
    await takeOverPage(site, RECORD, 'ArticleView', INSTALLED);
    const index = await loadStockIndex(site, RECORD, INSTALLED.version);
    expect(Object.keys(index.takenOver)).toEqual(['Home', 'ArticleView']);
    for (const path of [HOME_SHELL, ENTRY_SHELL, PREVIEW_SHELL]) {
      expect(read(path), path).toBe(shellFor(path, RECORD, { takenOver: ['Home', 'ArticleView'] }));
      expect(index.files[path]?.sha256, path).toBe(hashText(read(path)));
    }
    expect(read('.cairn-stock/src/theme/ArticleView.svelte')).toBe(read('src/theme/ArticleView.svelte'));
    expect(readdirSync(join(site, '.cairn-stock')).sort()).toEqual(['index.json', 'src']);
    const report = await listPages(site, RECORD, INSTALLED.version);
    expect(report.files.filter((file) => file.state !== 'stock').map((file) => `${file.path} ${file.state}`)).toEqual([
      `${HOME_SHELL} taken-over`,
      `${ENTRY_SHELL} taken-over`,
      `${PREVIEW_SHELL} taken-over`,
    ]);
  });

  it("a page and a part taken over together wire the part into the page's shell", async () => {
    // Each order: the page before its part, and the part before its page.
    await takeOverPage(site, RECORD, 'Home', INSTALLED);
    await takeOverPage(site, RECORD, 'EntryRow', INSTALLED);
    await takeOverPage(site, RECORD, 'SiteHeader', INSTALLED);
    await takeOverPage(site, RECORD, 'Layout', INSTALLED);
    const index = await loadStockIndex(site, RECORD, INSTALLED.version);
    for (const [path, view, part] of [
      [HOME_SHELL, 'Home', 'EntryRow'],
      [LAYOUT_SHELL, 'Layout', 'SiteHeader'],
    ]) {
      const text = read(path);
      expect(text, path).toContain(`import ${view} from '#theme/${view}.svelte';`);
      expect(text, path).toContain(`import ${part} from '#theme/${part}.svelte';`);
      expect(text, path).toContain(`parts={{ ${part} }}`);
      expect(index.files[path]?.sha256, path).toBe(hashText(text));
    }
  });

  it("keeps another shell's edit readable as an edit after it saves the first index", async () => {
    put(ENTRY_SHELL, `${read(ENTRY_SHELL)}<!-- the owner's line -->\n`);
    await takeOverPage(site, RECORD, 'Home', INSTALLED);
    const report = await listPages(site, RECORD, INSTALLED.version);
    expect(report.files.find((file) => file.path === ENTRY_SHELL)?.state).toBe('edited');
  });

  it('exits 2 with the help on stderr when no page is named', async () => {
    const run = await runCli(['take-over']);
    expect(run.exitCode).toBe(2);
    expect(run.stderr).toMatch(/^cairn take-over: no page or part given\n\nUsage: cairn take-over <page>/);
  });
});

describe('a cairn take-over that fails partway', () => {
  it('a take-over that fails after its first write removes what it wrote', async () => {
    const saved = '.cairn-stock/src/theme/ArticleView.svelte';
    // The entry shell is rewritten before the preview shell, which can't be.
    chmodSync(join(site, PREVIEW_SHELL), 0o444);
    const before = snapshot();
    const failed = await takeOverPage(site, RECORD, 'ArticleView', INSTALLED);
    expect(failed).toEqual({ ok: false, problem: expect.stringContaining('EACCES'), left: [] });
    expect(snapshot()).toEqual(before);
    expect(existsSync(join(site, '.cairn-stock'))).toBe(false);

    // A saved text an earlier run left is put back, not deleted.
    put(saved, 'an older text\n');
    await takeOverPage(site, RECORD, 'ArticleView', INSTALLED);
    expect(snapshot()).toEqual({ ...before, [join(site, saved)]: 'an older text\n' });

    // The last write, the index's, can fail too.
    chmodSync(join(site, PREVIEW_SHELL), 0o644);
    mkdirSync(join(site, '.cairn-stock/index.json.tmp'));
    expect(await takeOverPage(site, RECORD, 'ArticleView', INSTALLED)).toMatchObject({ ok: false, left: [] });
    expect(snapshot()).toEqual({ ...before, [join(site, saved)]: 'an older text\n' });
  });

  it('a take-over run again after that failure succeeds', async () => {
    vi.spyOn(process, 'cwd').mockReturnValue(site);
    chmodSync(join(site, PREVIEW_SHELL), 0o444);
    const failed = await runCli(['take-over', 'ArticleView']);
    expect(failed.exitCode).toBe(1);
    expect(failed.stderr).toMatch(/^The take-over of ArticleView stopped: EACCES.*\nEvery file is as it was\./);
    chmodSync(join(site, PREVIEW_SHELL), 0o644);
    const again = await runCli(['take-over', 'ArticleView']);
    expect(again.exitCode, again.stderr).toBe(0);
    const index = await loadStockIndex(site, RECORD, INSTALLED.version);
    expect(Object.keys(index.takenOver)).toEqual(['ArticleView']);
    for (const path of [ENTRY_SHELL, PREVIEW_SHELL]) {
      expect(read(path), path).toBe(shellFor(path, RECORD, { takenOver: ['ArticleView'] }));
      expect(index.files[path]?.sha256, path).toBe(hashText(read(path)));
    }
  });

  it('names each file it could not put back, and puts back the rest', async () => {
    vi.spyOn(process, 'cwd').mockReturnValue(site);
    const before = read(PREVIEW_SHELL);
    vi.mocked(writeStockIndex).mockImplementationOnce(async () => {
      chmodSync(join(site, ENTRY_SHELL), 0o444);
      throw new Error('the disk is full');
    });
    const failed = await runCli(['take-over', 'ArticleView']);
    expect(failed.exitCode).toBe(1);
    expect(failed.stderr).toContain('stopped: the disk is full\n');
    expect(failed.stderr).toContain(`These files couldn't be put back:\n  ${ENTRY_SHELL} couldn't be restored: EACCES`);
    expect(read(PREVIEW_SHELL)).toBe(before);
    expect(existsSync(join(site, 'src/theme/ArticleView.svelte'))).toBe(false);
    expect(existsSync(join(site, '.cairn-stock'))).toBe(false);
  });
});

/** A give-back that must refuse. */
function keeps(name: string, conditionId: string, force = false): Promise<CairnError> {
  return refuses(() => giveBackPage(site, RECORD, name, INSTALLED.version, force), conditionId);
}

const OLD_PAGE = 'src/routes/(site)/old/+page.svelte';
const OLD_LOAD = 'src/routes/(site)/old/+page.server.ts';
const OLD_PAGE_TEXT = "<script>import ArticleView from '#theme/ArticleView.svelte';</script>\n";

/** Records a file in the site's index as one cairn wrote with this text. */
function indexFile(path: string, text: string): void {
  const index = JSON.parse(read('.cairn-stock/index.json')) as { files: Record<string, unknown> };
  index.files[path] = { kind: 'shell', sha256: hashText(text) };
  put('.cairn-stock/index.json', JSON.stringify(index));
}

/** Writes and indexes files that no version now lists, as an update leaves a dropped route it kept. */
function putDropped(files: Record<string, string>): void {
  for (const [path, text] of Object.entries(files)) {
    put(path, text);
    indexFile(path, text);
  }
}

describe('cairn give-back', () => {
  it('gives back a part and restores each shell that passed it', async () => {
    await takeOverPage(site, RECORD, 'Home', INSTALLED);
    await takeOverPage(site, RECORD, 'EntryRow', INSTALLED);
    const report = await giveBackPage(site, RECORD, 'EntryRow', INSTALLED.version);
    expect(report.shells).toHaveLength(4);
    const index = await loadStockIndex(site, RECORD, INSTALLED.version);
    for (const path of report.shells) {
      expect(read(path), path).toBe(shellFor(path, RECORD, { takenOver: ['Home'] }));
      expect(index.files[path]?.sha256, path).toBe(hashText(read(path)));
    }
    expect(Object.keys(index.takenOver)).toEqual(['Home']);
    expect(existsSync(join(site, 'src/theme/EntryRow.svelte'))).toBe(false);
    expect(existsSync(join(site, '.cairn-stock/src/theme/EntryRow.svelte'))).toBe(false);
    expect(existsSync(join(site, HOME_COPY))).toBe(true);
  });

  it('give-back refuses a page not taken over with site.page-not-taken-over', async () => {
    await keeps('Home', 'site.page-not-taken-over');
    await keeps('Home', 'site.page-not-taken-over', true);
    await keeps('home', 'site.unknown-page');
  });

  it('give-back refuses when a shell it would rewrite was edited, and writes nothing', async () => {
    await takeOverPage(site, RECORD, 'ArticleView', INSTALLED);
    put(PREVIEW_SHELL, `${read(PREVIEW_SHELL)}<!-- the owner's line -->\n`);
    expect((await keeps('ArticleView', 'site.shell-edited')).message).toContain(PREVIEW_SHELL);
    await keeps('ArticleView', 'site.shell-edited', true);
  });

  it('give-back deletes and names a dropped shell that imports the copy, and the untouched dropped files beside it', async () => {
    vi.spyOn(process, 'cwd').mockReturnValue(site);
    await takeOverPage(site, RECORD, 'ArticleView', INSTALLED);
    await takeOverPage(site, RECORD, 'Home', INSTALLED);
    const usesHome = 'src/routes/(site)/older/+page.svelte';
    const outside = join(scratch, 'outside.txt');
    writeFileSync(outside, OLD_PAGE_TEXT);
    putDropped({ [OLD_PAGE]: OLD_PAGE_TEXT, [OLD_LOAD]: '// the load\n', [usesHome]: "import Home from '#theme/Home.svelte';\n" });
    indexFile('src/../../outside.txt', OLD_PAGE_TEXT);
    const run = await runCli(['give-back', 'ArticleView']);
    expect(run.exitCode, run.stderr).toBe(0);
    expect(run.stdout).toContain(`Also deleted, because the installed version no longer writes them:\n  ${OLD_PAGE}\n  ${OLD_LOAD}\n\n`);
    expect(existsSync(join(site, dirname(OLD_PAGE)))).toBe(false);
    expect(existsSync(join(site, usesHome))).toBe(true);
    expect(existsSync(outside)).toBe(true);
    const { files } = await loadStockIndex(site, RECORD, INSTALLED.version);
    expect(Object.keys(files)).not.toContain(OLD_PAGE);
    expect(Object.keys(files)).not.toContain(OLD_LOAD);
    expect(Object.keys(files)).toContain(usesHome);
  });

  it('give-back refuses an edited dropped shell with site.shell-edited and writes nothing', async () => {
    await takeOverPage(site, RECORD, 'ArticleView', INSTALLED);
    putDropped({ [OLD_PAGE]: OLD_PAGE_TEXT, [OLD_LOAD]: '// the load\n' });
    put(OLD_PAGE, `${OLD_PAGE_TEXT}<!-- the owner's line -->\n`);
    expect((await keeps('ArticleView', 'site.shell-edited')).message).toContain(`:\n  ${OLD_PAGE}\n`);
    await keeps('ArticleView', 'site.shell-edited', true);

    put(OLD_PAGE, OLD_PAGE_TEXT);
    put(OLD_LOAD, "// the owner's load\n");
    expect((await keeps('ArticleView', 'site.shell-edited')).message).toContain(`:\n  ${OLD_LOAD}\n`);
  });

  it('give-back leaves a dropped route whose page no longer imports the copy', async () => {
    await takeOverPage(site, RECORD, 'ArticleView', INSTALLED);
    putDropped({ [OLD_PAGE]: OLD_PAGE_TEXT, [OLD_LOAD]: '// the load\n' });
    put(OLD_PAGE, "<p>The owner's page</p>\n");
    const report = await giveBackPage(site, RECORD, 'ArticleView', INSTALLED.version);
    expect(report.dropped).toEqual([]);
    expect(read(OLD_PAGE)).toBe("<p>The owner's page</p>\n");
    expect(read(OLD_LOAD)).toBe('// the load\n');
  });

  it('refuses a copy whose saved text is gone, and reads a CRLF checkout as unedited', async () => {
    await takeOverPage(site, RECORD, 'Home', INSTALLED);
    const saved = read('.cairn-stock/src/theme/Home.svelte');
    rmSync(join(site, '.cairn-stock/src/theme/Home.svelte'));
    expect((await keeps('Home', 'site.copy-edited')).message).toContain('is gone');
    put('.cairn-stock/src/theme/Home.svelte', saved);
    put(HOME_COPY, saved.replaceAll('\n', '\r\n'));
    await giveBackPage(site, RECORD, 'Home', INSTALLED.version);
    expect(existsSync(join(site, HOME_COPY))).toBe(false);
  });

  it('exits 1 on an edited copy, and 0 with --force', async () => {
    vi.spyOn(process, 'cwd').mockReturnValue(site);
    await takeOverPage(site, RECORD, 'Home', INSTALLED);
    put(HOME_COPY, `${read(HOME_COPY)}<!-- the owner's line -->\n`);
    const refused = await runCli(['give-back', 'Home']);
    expect(refused.exitCode).toBe(1);
    expect(refused.stderr).toContain('site.copy-edited');
    const forced = await runCli(['give-back', 'Home', '--force']);
    expect(forced.exitCode, forced.stderr).toBe(0);
    expect(forced.stdout).toMatch(/^Gave back Home\./);
    expect(existsSync(join(site, HOME_COPY))).toBe(false);
  });

  it('exits 2 with the help on stderr when no page is named', async () => {
    const run = await runCli(['give-back']);
    expect(run.exitCode).toBe(2);
    expect(run.stderr).toMatch(/^cairn give-back: no page or part given\n\nUsage: cairn give-back <page>/);
  });
});

describe('cairn changes', () => {
  it('changes refuses a page not taken over with site.page-not-taken-over', async () => {
    await refuses(() => pageChanges(site, RECORD, 'Home', INSTALLED), 'site.page-not-taken-over');
    await refuses(() => pageChanges(site, RECORD, 'home', INSTALLED), 'site.unknown-page');
  });

  it('diffs the saved text against the installed text, never the copy, and writes nothing', async () => {
    await takeOverPage(site, RECORD, 'Home', INSTALLED);
    put(HOME_COPY, `${read(HOME_COPY)}<!-- the owner's line -->\n`);
    const saved = read('.cairn-stock/src/theme/Home.svelte');
    expect(await pageChanges(site, RECORD, 'Home', INSTALLED)).toEqual({ ok: true, diff: '' });
    // A checkout that turned the saved text into CRLF holds the same text.
    put('.cairn-stock/src/theme/Home.svelte', saved.replaceAll('\n', '\r\n'));
    expect(await pageChanges(site, RECORD, 'Home', INSTALLED)).toEqual({ ok: true, diff: '' });
    // A saved text that lacks a line stands for a version that didn't have it.
    put('.cairn-stock/src/theme/Home.svelte', `<!-- an older line -->\n${saved}`);
    const before = snapshot();
    const report = await pageChanges(site, RECORD, 'Home', INSTALLED);
    expect(report.ok && report.diff.split('\n').slice(0, 2)).toEqual([
      '--- .cairn-stock/src/theme/Home.svelte',
      `+++ themes/waymark/Home.svelte, cairn ${INSTALLED.version}`,
    ]);
    expect(report.ok && report.diff.split('\n').filter((line) => /^[-+][^-+]/.test(line))).toEqual(['-<!-- an older line -->']);
    expect(snapshot()).toEqual(before);
  });

  it("shows a change in a site whose Git attributes say the saved text has no diff", async () => {
    execFileSync('git', ['init', '--quiet'], { cwd: site });
    put('.gitattributes', '.cairn-stock/** -diff\n');
    await takeOverPage(site, RECORD, 'Home', INSTALLED);
    put('.cairn-stock/src/theme/Home.svelte', `<!-- an older line -->\n${read('.cairn-stock/src/theme/Home.svelte')}`);
    const report = await pageChanges(site, RECORD, 'Home', INSTALLED);
    expect(report.ok && report.diff).toContain('\n-<!-- an older line -->\n');
  });

  it('exits 2 with the help on stderr when no page is named', async () => {
    const run = await runCli(['changes']);
    expect(run.exitCode).toBe(2);
    expect(run.stderr).toMatch(/^cairn changes: no page or part given\n\nUsage: cairn changes <page>/);
  });
});
