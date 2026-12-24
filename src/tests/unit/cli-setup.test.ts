// cairn-cms: setup's first step, which writes a new site's files into a folder. Each case runs it in a
// scratch folder and reads back what the folder holds.
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { hasSiteFiles, writeSiteFiles } from '../../lib/cli/setup/index.js';
import type { SiteRecord } from '../../lib/site/record.js';

const SHOWCASE = JSON.parse(readFileSync('examples/showcase/cairn-site.json', 'utf8')) as SiteRecord;
/** The organization set carries a site config of its own, so the set's name is there to replace. */
const RECORD: SiteRecord = { ...SHOWCASE, kind: 'organization' };
// Longer than a line `yaml` would fold, and holding characters YAML reads as syntax.
const SITE_NAME = "Harbor & Hill: the walking club for everybody who lives between the old harbor and the hill #1";
const INPUT = { record: RECORD, siteName: SITE_NAME };
const INDEX = '.cairn-stock/index.json';
const CONFIG = 'src/site/site.config.yaml';
const LAUNCHER_PACKAGE = JSON.stringify({ private: true, dependencies: { '@glw907/cairn-cms': '1.0.0' } });

let site: string;

beforeEach(() => {
  site = mkdtempSync(join(process.env.TMPDIR ?? tmpdir(), 'cairn-setup-'));
});
afterEach(() => {
  rmSync(site, { recursive: true, force: true });
});

const read = (path: string): string => readFileSync(join(site, path), 'utf8');

function put(path: string, text: string): void {
  mkdirSync(dirname(join(site, path)), { recursive: true });
  writeFileSync(join(site, path), text);
}

/** Every file in the folder with its bytes, by path. */
function snapshot(): Record<string, string> {
  const files = readdirSync(site, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile());
  const paths = files.map((entry) => join(entry.parentPath, entry.name)).sort();
  return Object.fromEntries(paths.map((path) => [path.slice(site.length + 1), readFileSync(path, 'base64')]));
}

describe('writeSiteFiles', () => {
  it("writes every file, the site's name over the set's, and the index last", async () => {
    expect(await hasSiteFiles(site)).toBe(false);
    const written = await writeSiteFiles(site, INPUT);
    expect(written.at(-1)).toBe(INDEX);
    expect(Object.keys(snapshot())).toEqual([...written].sort());
    expect(existsSync(join(site, '.cairn'))).toBe(false);
    expect(await hasSiteFiles(site)).toBe(true);

    const set = readFileSync(`sets/organization/${CONFIG}`, 'utf8');
    const name = /^siteName: .*$/m;
    expect(parse(set).siteName).not.toBe(SITE_NAME);
    expect(parse(read(CONFIG))).toEqual({ ...parse(set), siteName: SITE_NAME });
    expect(read(CONFIG).replace(name, '')).toBe(set.replace(name, ''));
  });

  it('runs over what a launcher leaves', async () => {
    put('package.json', LAUNCHER_PACKAGE);
    put('package-lock.json', '{}');
    put('node_modules/@glw907/cairn-cms/package.json', '{}');
    put('.cairn/setup.json', '{}');
    const written = await writeSiteFiles(site, INPUT);
    expect(written).toContain('package.json');
    expect(Object.keys(JSON.parse(read('package.json')).dependencies).length).toBeGreaterThan(1);
    expect(read('package-lock.json')).toBe('{}');
    expect(read('.cairn/setup.json')).toBe('{}');
    expect(readdirSync(join(site, '.cairn'))).toEqual(['setup.json']);
  });

  it('refuses a folder that holds anything else with setup.folder-not-empty and writes nothing', async () => {
    put('package.json', JSON.stringify({ dependencies: { '@glw907/cairn-cms': '1.0.0' }, devDependencies: { vite: '8.0.0' } }));
    put('.git/HEAD', 'ref: refs/heads/main\n');
    put('notes/plan.md', 'mine\n');
    put('src/app.html', '<!-- mine -->\n');
    symlinkSync(join(site, 'notes'), join(site, 'static'));
    const before = snapshot();
    await expect(writeSiteFiles(site, INPUT)).rejects.toMatchObject({
      conditionId: 'setup.folder-not-empty',
      message: expect.stringContaining(
        [`${site} already holds:`, '  .git/', '  notes/', '  package.json', '  src/app.html', '  static', ''].join('\n'),
      ),
    });
    expect(snapshot()).toEqual(before);
    expect(existsSync(join(site, '.cairn'))).toBe(false);
  });

  it('finishes a run that stopped between two files', async () => {
    put('package.json', LAUNCHER_PACKAGE);
    // A folder that takes no new file stops the run at the first file inside it.
    mkdirSync(join(site, 'src/site'), { recursive: true });
    chmodSync(join(site, 'src/site'), 0o555);
    await expect(writeSiteFiles(site, INPUT)).rejects.toMatchObject({ code: 'EACCES' });
    chmodSync(join(site, 'src/site'), 0o755);
    const stopped = snapshot();
    const first = Object.keys(stopped).filter((path) => !path.startsWith('.cairn/'));
    expect(first.length).toBeGreaterThan(1);
    expect(stopped).not.toHaveProperty([INDEX]);
    expect(await hasSiteFiles(site)).toBe(false);

    const second = await writeSiteFiles(site, INPUT);
    expect(second.at(-1)).toBe(INDEX);
    const finished = snapshot();
    expect(Object.keys(finished)).toEqual([...new Set([...first, ...second])].sort());
    expect(await hasSiteFiles(site)).toBe(true);
    expect(await writeSiteFiles(site, INPUT)).toEqual([]);

    rmSync(site, { recursive: true });
    await writeSiteFiles(site, INPUT);
    expect(snapshot()).toEqual(finished);
  });
});
