import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { shellFor, shellPaths } from '../../lib/scaffold/shell.js';
import { siteFiles } from '../../lib/scaffold/site-files.js';
import type { SiteRecord } from '../../lib/site/record.js';
import { walk } from '../../../scripts/walk-files.mjs';
import { readSetPaths } from '../../lib/cli/setup/starter-set.js';
import { writeSiteFiles } from '../../lib/cli/setup/write-files.js';
import { listedPaths, setRecordTheme, writeSite } from '../../../scripts/build/write-site.mjs';

const ROOT = process.cwd();
const HOME = 'src/routes/(site)/+page.svelte';
const WAYMARK_PATHS = shellPaths({ theme: 'waymark' });
const SHELLS = WAYMARK_PATHS.map((path) => ({ path, kind: 'shell' as const, text: shellFor(path, { theme: 'waymark' }) }));
const NOTHING = new Set<string>();
const ORGANIZATION_SET = await readSetPaths('organization');

const RECORD: SiteRecord = {
  kind: 'blog',
  features: [],
  theme: 'waymark',
  themeOptions: {},
  scaffold: { engine: '0.0.0' },
  deploy: {
    publicOrigin: 'https://example.test',
    emailFrom: 'cms@example.test',
    github: { owner: 'o', repo: 'r', branch: 'main', appId: '1', installationId: '2' },
  },
};
/** The files a plain run writes: every shell and generated file of a made site. */
const REWRITTEN = siteFiles(RECORD)
  .filter((file) => file.source === undefined)
  .filter((file) => file.kind !== 'owner');

const made: string[] = [];

afterEach(() => {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});

/** An empty folder the test owns. */
function emptySite(): string {
  const site = mkdtempSync(join(tmpdir(), 'write-site-'));
  made.push(site);
  return site;
}

describe('writeSite: writes or checks a site against siteFiles', () => {
  it('writes src/theme shells for a packaged theme, and none for a theme the package lacks', () => {
    const site = emptySite();
    writeSite({ site, files: SHELLS, check: false, keep: NOTHING });
    const written = walk(site, () => true).map((file: string) => relative(site, file));
    expect(written.sort()).toEqual([...WAYMARK_PATHS].sort());
    expect(written.filter((path) => path.startsWith('src/theme/')).length).toBeGreaterThanOrEqual(5);
    expect(shellPaths({ theme: 'pennant' })).toEqual(WAYMARK_PATHS);
    expect(shellPaths({ theme: 'survey' })).toEqual(WAYMARK_PATHS);
    expect(shellPaths({ theme: 'nope' }).some((path) => path.startsWith('src/theme/'))).toBe(false);
  });

  it('names a hand-edited shell when checking, and writes nothing', () => {
    const site = emptySite();
    const text = shellFor(HOME, { theme: 'waymark' });
    writeSite({ site, files: SHELLS, check: false, keep: NOTHING });
    writeFileSync(join(site, HOME), `${text}\n`);
    expect(writeSite({ site, files: SHELLS, check: true, keep: NOTHING })).toEqual([HOME]);
    expect(readFileSync(join(site, HOME), 'utf8')).toBe(`${text}\n`);
    expect(writeSite({ site, files: SHELLS, check: false, keep: NOTHING })).toEqual([HOME]);
    expect(writeSite({ site, files: SHELLS, check: true, keep: NOTHING })).toEqual([]);
  });

  it('names a hand-edited generated file when checking', () => {
    const site = emptySite();
    writeSite({ site, files: REWRITTEN, check: false, keep: NOTHING });
    writeFileSync(join(site, 'src/app.html'), '<!-- edited -->\n');
    expect(writeSite({ site, files: REWRITTEN, check: true, keep: NOTHING })).toEqual(['src/app.html']);
  });

  it('never overwrites a listed path', () => {
    const site = emptySite();
    writeFileSync(join(site, 'scaffold-exceptions.json'), JSON.stringify([{ path: 'src/app.html', reason: 'kept' }]));
    mkdirSync(join(site, 'src'));
    writeFileSync(join(site, 'src/app.html'), '<!-- the site keeps this -->\n');
    const keep = listedPaths(site);
    expect(writeSite({ site, files: REWRITTEN, check: false, keep })).not.toContain('src/app.html');
    expect(readFileSync(join(site, 'src/app.html'), 'utf8')).toBe('<!-- the site keeps this -->\n');
    expect(writeSite({ site, files: REWRITTEN, check: true, keep })).toEqual([]);
  });

  it('copies a starter set file from the package, byte for byte', () => {
    const site = emptySite();
    expect(ORGANIZATION_SET).toContain('sets/organization/cairn-set.json');
    const record = { ...RECORD, kind: 'organization' };
    const files = siteFiles(record, { set: ORGANIZATION_SET }).filter(
      (file) => file.source !== undefined && file.path !== 'src/site/site.config.yaml',
    );
    expect(files.length).toBeGreaterThan(0);
    return writeSiteFiles(site, { record, siteName: 'demo' }).then(async () => {
      for (const file of files) {
        expect(readFileSync(join(site, file.path)).equals(readFileSync(join(ROOT, file.source ?? '')))).toBe(true);
      }
      expect(await readSetPaths('no-such-kind')).toEqual([]);
    });
  });
});

describe('setRecordTheme: names a theme in a site record', () => {
  it('writes the theme key and keeps every other field', () => {
    const site = emptySite();
    writeFileSync(join(site, 'cairn-site.json'), '{\n  "format": "1",\n  "theme": "waymark"\n}\n');
    setRecordTheme(site, 'pennant');
    expect(JSON.parse(readFileSync(join(site, 'cairn-site.json'), 'utf8'))).toEqual({ format: '1', theme: 'pennant' });
  });

  it('leaves a record that already names the theme byte for byte alone', () => {
    const site = emptySite();
    const text = '{"format":"1","theme":"pennant"}';
    writeFileSync(join(site, 'cairn-site.json'), text);
    setRecordTheme(site, 'pennant');
    expect(readFileSync(join(site, 'cairn-site.json'), 'utf8')).toBe(text);
  });

  it('throws for a site with no record', () => {
    expect(() => setRecordTheme(emptySite(), 'pennant')).toThrow(/no cairn-site.json/);
  });
});
