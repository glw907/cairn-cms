// cairn-cms: `cairn take-over`, run in process against a site folder the test writes from the
// installed `siteFiles`. These cover the refusals, each with the site left byte for byte as it was,
// the import rewrite over both themes, and the index the command saves. An installed site that
// type-checks and builds with its copy is `site-copies.test.ts`.
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { runCli } from '../../lib/cli/frame.js';
import { listPages } from '../../lib/cli/site/pages.js';
import { hashText, loadStockIndex } from '../../lib/cli/site/stock-index.js';
import { readStockSource } from '../../lib/cli/site/stock-source.js';
import { takeOverPage } from '../../lib/cli/site/take-over.js';
import { CairnError } from '../../lib/diagnostics/error.js';
import { shellFor, themePages } from '../../lib/scaffold/shell.js';
import { siteFiles } from '../../lib/scaffold/site-files.js';
import type { SiteRecord } from '../../lib/site/record.js';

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

/** Runs a take-over that must refuse, and checks its condition and that it wrote nothing. */
async function refusal(name: string, conditionId: string, installed = INSTALLED): Promise<CairnError> {
  const before = snapshot();
  const failure = await takeOverPage(site, RECORD, name, installed).catch((err: unknown) => err);
  expect(failure).toBeInstanceOf(CairnError);
  expect((failure as CairnError).conditionId).toBe(conditionId);
  expect(snapshot()).toEqual(before);
  return failure as CairnError;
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

describe('cairn take-over', () => {
  it('rewrites every relative import of each view and part of both themes, and nothing else', async () => {
    for (const theme of ['waymark', 'pennant']) {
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
    for (const [path, view, part] of [
      [HOME_SHELL, 'Home', 'EntryRow'],
      [LAYOUT_SHELL, 'Layout', 'SiteHeader'],
    ]) {
      const text = read(path);
      expect(text, path).toContain(`import ${view} from '#theme/${view}.svelte';`);
      expect(text, path).toContain(`import ${part} from '#theme/${part}.svelte';`);
      expect(text, path).toContain(`parts={{ ${part} }}`);
    }
    const index = await loadStockIndex(site, RECORD, INSTALLED.version);
    expect(index.files[HOME_SHELL]?.sha256).toBe(hashText(read(HOME_SHELL)));
    expect(index.files[LAYOUT_SHELL]?.sha256).toBe(hashText(read(LAYOUT_SHELL)));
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
