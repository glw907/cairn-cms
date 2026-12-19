import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { findPackageJSON } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cloudflareConfig, type CloudflareResources } from '../../lib/scaffold/cloudflare.js';
import { siteFiles, type SiteFile } from '../../lib/scaffold/site-files.js';
import { readSiteRecord, type SiteRecord } from '../../lib/site/record.js';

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

/** The Worker, database, and bucket the showcase's own `cloudflare.config.ts` declares. */
const SHOWCASE_RESOURCES: CloudflareResources = {
  workerName: 'cairn-showcase',
  authDatabase: { name: 'cairn-showcase-auth', id: '00000000-0000-4000-8000-000000000000' },
  mediaBucket: 'cairn-showcase-media',
};

/** The showcase's record, as `siteFiles` reads it. */
function showcaseRecord(): SiteRecord {
  const read = readSiteRecord(SHOWCASE);
  if (read === undefined || 'problem' in read) throw new Error(`the showcase's record: ${read?.problem ?? 'missing'}`);
  return read.record;
}

/** What `siteFiles` writes for the showcase's own record and resources. */
function showcaseSiteFiles(): SiteFile[] {
  return siteFiles(showcaseRecord(), { resources: SHOWCASE_RESOURCES });
}

/** The showcase's exceptions list, as committed. */
function realExceptions(): Exception[] {
  return JSON.parse(readFileSync(join(SHOWCASE, EXCEPTIONS_FILE), 'utf8')) as Exception[];
}

/** How a departure names a file `siteFiles` rewrites. */
const WRITTEN_AS = { shell: 'a shell', generated: 'a generated file' } as const;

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
    // The list is parsed JSON, so an entry can lack its reason whatever its type says.
    if (typeof reason !== 'string' || reason.trim() === '') found.push(`listed with no reason: ${path}`);
    if (path.includes('*')) found.push(`listed as a pattern: ${path}`);
    const kind = kinds.get(path);
    if (kind !== undefined && kind !== 'owner') found.push(`listed though siteFiles writes it as ${WRITTEN_AS[kind]}: ${path}`);
    else if (!showcase.paths.has(path)) found.push(`listed but no showcase file: ${path}`);
  }
  for (const path of showcase.paths) {
    if (!kinds.has(path) && !listed.has(path)) found.push(`on no list: ${path}`);
  }
  return found;
}

const showcase = realShowcase();
const files = showcaseSiteFiles();
const exceptions = realExceptions();

describe('the showcase is a made site', () => {
  it('the showcase equals siteFiles for its own record', () => {
    expect(departures(files, showcase, exceptions)).toEqual([]);
  });

  it('fails when a shell is deleted from the showcase', () => {
    const paths = new Set(showcase.paths);
    paths.delete('src/hooks.server.ts');
    expect(departures(files, { ...showcase, paths }, exceptions)).toEqual(['missing shell: src/hooks.server.ts']);
  });

  it('fails when a showcase file is on no list', () => {
    const paths = new Set([...showcase.paths, 'src/lib/stray.ts']);
    expect(departures(files, { ...showcase, paths }, exceptions)).toEqual(['on no list: src/lib/stray.ts']);
  });

  it('fails when a generated file differs', () => {
    const read = (path: string) => (path === 'vite.config.ts' ? '// edited by hand\n' : showcase.read(path));
    expect(departures(files, { ...showcase, read }, exceptions)).toEqual(['differs from siteFiles: vite.config.ts']);
  });

  it('refuses an exception that names a shell, a generated file, a folder, or a pattern', () => {
    const listed = [
      ...exceptions,
      { path: 'src/params.ts', reason: 'a shell' },
      { path: 'src/app.html', reason: 'a generated file' },
      { path: 'e2e', reason: 'a folder' },
      { path: 'e2e/*.spec.ts', reason: 'a pattern' },
      { path: 'README.md', reason: '' },
    ];
    expect(departures(files, showcase, listed)).toEqual([
      'listed though siteFiles writes it as a shell: src/params.ts',
      'listed though siteFiles writes it as a generated file: src/app.html',
      'listed but no showcase file: e2e',
      'listed as a pattern: e2e/*.spec.ts',
      'listed but no showcase file: e2e/*.spec.ts',
      'listed with no reason: README.md',
    ]);
  });
});

/** One binding as the loader parses it. */
interface Binding {
  type: string;
  value?: string;
}
/** The part of a parsed config these tests read. */
interface LoadedConfig {
  worker: { env: Record<string, Binding> } & Record<string, unknown>;
}
type Loader = (path: string, options: { isPreview: boolean; mode: undefined }) => Promise<{ config: LoadedConfig }>;

// The loader is found from `cf`'s own folder, as a site's tools find it. The written config goes
// outside `node_modules`, where Node refuses to strip types, beside a link that resolves `cf/config`.
let load: Loader;
let dir: string;

beforeAll(async () => {
  const cf = findPackageJSON('cf', pathToFileURL(join(process.cwd(), 'package.json')));
  const pkg = cf && findPackageJSON('@cloudflare/config', pathToFileURL(cf));
  if (!pkg) throw new Error('cf and @cloudflare/config must be installed');
  ({ loadAndParseConfig: load } = (await import(pathToFileURL(join(dirname(pkg), 'dist/index.mjs')).href)) as { loadAndParseConfig: Loader });
  dir = mkdtempSync(join(tmpdir(), 'showcase-config-'));
  symlinkSync(join(process.cwd(), 'node_modules'), join(dir, 'node_modules'));
});

afterAll(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
});

/**
 * The showcase's config as the loader parses it, with `VITE_CAIRN_E2E` set as given for the read.
 * The loader evaluates the module on every call, so each read sees its own value.
 */
async function showcaseConfig(e2e: string | undefined): Promise<LoadedConfig> {
  const before = process.env.VITE_CAIRN_E2E;
  if (e2e === undefined) delete process.env.VITE_CAIRN_E2E;
  else process.env.VITE_CAIRN_E2E = e2e;
  try {
    return (await load(join(SHOWCASE, 'cloudflare.config.ts'), { isPreview: false, mode: undefined })).config;
  } finally {
    if (before === undefined) delete process.env.VITE_CAIRN_E2E;
    else process.env.VITE_CAIRN_E2E = before;
  }
}

describe("the showcase's Cloudflare config is a made site's", () => {
  it("the showcase's Cloudflare config equals cloudflareConfig's but for APP_DB", async () => {
    const showcase = await showcaseConfig(undefined);
    // The showcase serves on the preview's address, so its origin is that address and not the
    // record's. Every other value is the one setup writes.
    const origin = showcase.worker.env.PUBLIC_ORIGIN?.value;
    expect(origin).toBeDefined();
    const record = showcaseRecord();
    const file = join(dir, 'cloudflare.config.ts');
    writeFileSync(file, cloudflareConfig({ deploy: { ...record.deploy, publicOrigin: origin! } }, SHOWCASE_RESOURCES));
    const made = (await load(file, { isPreview: false, mode: undefined })).config;
    const { APP_DB, ...env } = showcase.worker.env;
    expect(APP_DB).toMatchObject({ type: 'd1' });
    expect({ ...showcase, worker: { ...showcase.worker, env } }).toEqual(made);
  });

  it("a default build's config declares no CAIRN_DEV_BACKEND", async () => {
    const plain = await showcaseConfig(undefined);
    expect(plain.worker.env).not.toHaveProperty('CAIRN_DEV_BACKEND');
    expect(plain.worker.env).not.toHaveProperty('CAIRN_DEV_CONTENT');
    const e2e = await showcaseConfig('1');
    expect(e2e.worker.env.CAIRN_DEV_BACKEND).toEqual({ type: 'secret' });
    expect(e2e.worker.env.CAIRN_DEV_CONTENT).toEqual({ type: 'secret' });
  });
});
