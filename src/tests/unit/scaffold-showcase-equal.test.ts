import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { siteFiles, type SiteFile } from '../../lib/scaffold/site-files.js';
import { readSiteRecord } from '../../lib/site/record.js';

const SHOWCASE = 'examples/showcase';
const EXCEPTIONS_FILE = 'scaffold-exceptions.json';

/** One entry of the showcase's exceptions list: a file a made site does not hold, and why. */
interface Exception {
  readonly path: string;
  readonly reason: string;
}

/** The showcase as the comparison reads it: its file paths and a reader for one file's text. */
interface Showcase {
  readonly paths: ReadonlySet<string>;
  read(path: string): string;
}

/**
 * The showcase's files, from the site's root: every file git tracks or would track, so a new file
 * counts before its first commit and an ignored build output never does.
 */
function realShowcase(): Showcase {
  const listed = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '--', SHOWCASE], {
    encoding: 'utf8',
    maxBuffer: 1 << 26,
  });
  const paths = listed
    .split('\n')
    .filter((path) => path !== '' && existsSync(path))
    .map((path) => path.slice(SHOWCASE.length + 1));
  return { paths: new Set(paths), read: (path) => readFileSync(join(SHOWCASE, path), 'utf8') };
}

/** What `siteFiles` writes for the showcase's own record. */
function showcaseSiteFiles(): SiteFile[] {
  const read = readSiteRecord(SHOWCASE);
  if (read === undefined || 'problem' in read) throw new Error(`the showcase's record: ${read?.problem ?? 'missing'}`);
  // The resources only make wrangler.jsonc one of the owner's files, which the comparison never reads.
  return siteFiles(read.record, {
    resources: { workerName: 'showcase', authDatabase: { name: 'showcase-auth', id: '0' }, mediaBucket: 'showcase-media' },
  });
}

/** The showcase's exceptions list, as committed. */
function realExceptions(): Exception[] {
  return JSON.parse(readFileSync(join(SHOWCASE, EXCEPTIONS_FILE), 'utf8')) as Exception[];
}

/**
 * Every way the showcase departs from a made site, one line each. A shell or a generated file must
 * be in the showcase, byte for byte. Every other showcase file must be one of the owner's files or
 * an entry on the exceptions list, and every entry names one showcase file that is neither a shell
 * nor a generated file, with a reason.
 */
function departures(files: readonly SiteFile[], showcase: Showcase, exceptions: readonly Exception[]): string[] {
  const found: string[] = [];
  const kinds = new Map(files.map((file) => [file.path, file.kind]));
  for (const file of files) {
    if (file.kind === 'owner') continue;
    if (!showcase.paths.has(file.path)) found.push(`missing ${file.kind}: ${file.path}`);
    else if (showcase.read(file.path) !== file.text) found.push(`differs from siteFiles: ${file.path}`);
  }
  const listed = new Set<string>();
  for (const { path, reason } of exceptions) {
    if (listed.has(path)) found.push(`listed twice: ${path}`);
    listed.add(path);
    if (typeof reason !== 'string' || reason.trim() === '') found.push(`listed with no reason: ${path}`);
    if (path.includes('*')) found.push(`listed as a pattern: ${path}`);
    const kind = kinds.get(path);
    if (kind === 'shell' || kind === 'generated') found.push(`listed though siteFiles writes it as ${kind === 'shell' ? 'a shell' : 'a generated file'}: ${path}`);
    else if (!showcase.paths.has(path)) found.push(`listed but no showcase file: ${path}`);
  }
  for (const path of showcase.paths) {
    if (!kinds.has(path) && !listed.has(path)) found.push(`on no list: ${path}`);
  }
  return found;
}

/** A copy of the real showcase with one change, for the tests that prove a departure is caught. */
function changedShowcase(change: { remove?: string; add?: string; text?: [path: string, text: string] }): Showcase {
  const real = realShowcase();
  const paths = new Set(real.paths);
  if (change.remove !== undefined) paths.delete(change.remove);
  if (change.add !== undefined) paths.add(change.add);
  return {
    paths,
    read: (path) => (change.text?.[0] === path ? change.text[1] : real.read(path)),
  };
}

describe('the showcase is a made site', () => {
  it('the showcase equals siteFiles for its own record', () => {
    expect(departures(showcaseSiteFiles(), realShowcase(), realExceptions())).toEqual([]);
  });

  it('fails when a shell is deleted from the showcase', () => {
    const showcase = changedShowcase({ remove: 'src/hooks.server.ts' });
    expect(departures(showcaseSiteFiles(), showcase, realExceptions())).toEqual(['missing shell: src/hooks.server.ts']);
  });

  it('fails when a showcase file is on no list', () => {
    const showcase = changedShowcase({ add: 'src/lib/stray.ts' });
    expect(departures(showcaseSiteFiles(), showcase, realExceptions())).toEqual(['on no list: src/lib/stray.ts']);
  });

  it('fails when a generated file differs', () => {
    const showcase = changedShowcase({ text: ['vite.config.ts', '// edited by hand\n'] });
    expect(departures(showcaseSiteFiles(), showcase, realExceptions())).toEqual(['differs from siteFiles: vite.config.ts']);
  });

  it('refuses an exception that names a shell, a generated file, a folder, or a pattern', () => {
    const exceptions = [
      ...realExceptions(),
      { path: 'src/params.ts', reason: 'a shell' },
      { path: 'src/app.html', reason: 'a generated file' },
      { path: 'e2e', reason: 'a folder' },
      { path: 'e2e/*.spec.ts', reason: 'a pattern' },
      { path: 'README.md', reason: '' },
    ];
    expect(departures(showcaseSiteFiles(), realShowcase(), exceptions)).toEqual([
      'listed though siteFiles writes it as a shell: src/params.ts',
      'listed though siteFiles writes it as a generated file: src/app.html',
      'listed but no showcase file: e2e',
      'listed as a pattern: e2e/*.spec.ts',
      'listed but no showcase file: e2e/*.spec.ts',
      'listed with no reason: README.md',
    ]);
  });
});
