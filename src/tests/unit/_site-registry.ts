// cairn-cms: a test registry for the `@glw907` scope only, so a site copy installs fixture versions
// of the engine as a site installs a release, with no test-only seam in the command under test. It
// serves a packument per package, the tarballs, and `dist-tags` the test sets. Every other package
// still comes from npm's cache, or from the public registry on a cache miss; the npmrc it writes
// sets `prefer-offline` so a warm cache answers first.
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { dirname, join } from 'node:path';
import type { Fixture } from './_site-fixture.js';
import { harnessRoot, type PackedPackage } from './_site-pack.js';

/** One version the registry serves. */
interface ServedVersion {
  readonly manifest: PackedPackage['manifest'];
  readonly integrity: string;
  readonly shasum: string;
}

/** The scoped registry, running on a loopback port. */
export interface SiteRegistry {
  /** The registry's base URL, ending in a slash. */
  readonly url: string;
  /** The folder holding the npmrc. */
  readonly dir: string;
  /** The npmrc that points the scope here, for `npm_config_userconfig`. */
  readonly npmrc: string;
  /** Each request served, as `GET /path`, in order. */
  readonly requests: string[];
  /** An environment for a site's child processes: the npmrc set, and without what this test run and the machine's git add. */
  env(extra?: NodeJS.ProcessEnv): NodeJS.ProcessEnv;
  /** Serves both packages of a fixture. */
  publish(fixture: Fixture): Promise<void>;
  /** Serves one packed package. */
  serve(packed: PackedPackage): Promise<void>;
  /** Points one package's tag at a version already published. */
  tag(name: string, tag: string, version: string): void;
  /** The tarball path a package version is served at. */
  tarballPath(name: string, version: string): string;
  /** Stops the server and removes its folder. */
  close(): Promise<void>;
}

/**
 * Drops the variables `npm run` exports to its script, so a child npm reads its config from the
 * test's npmrc and not from the root package that started the test run. npm's cache folder stays,
 * since the copies rest on a warm cache. npm turns on Node's compile cache, which defaults to a
 * folder under `TMPDIR`, so a child's goes in the registry's folder and leaves with it. What Vitest
 * exports goes too, since a site builds and runs its own Vitest, and git reads none of the machine's
 * config.
 */
function childEnv(npmrc: string, extra: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {};
  for (const [key, value] of Object.entries(process.env)) {
    const lower = key.toLowerCase();
    if (lower.startsWith('npm_package_') || lower.startsWith('npm_lifecycle_') || key === 'INIT_CWD') continue;
    if (lower.startsWith('npm_config_') && lower !== 'npm_config_cache') continue;
    if (key.startsWith('VITEST') || key === 'TEST' || key === 'NODE_ENV') continue;
    env[key] = value;
  }
  return {
    ...env,
    npm_config_userconfig: npmrc,
    NODE_COMPILE_CACHE: join(dirname(npmrc), 'node-compile-cache'),
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_CONFIG_GLOBAL: '/dev/null',
    ...extra,
  };
}

/** Starts the registry on a free loopback port with its folder under the harness root. */
export async function startSiteRegistry(): Promise<SiteRegistry> {
  const dir = await mkdtemp(join(harnessRoot(), 'cairn-site-registry-'));
  const packages = new Map<string, { versions: Map<string, ServedVersion>; tags: Record<string, string> }>();
  const tarballs = new Map<string, string>();
  const requests: string[] = [];
  let url = '';

  const packument = (name: string): unknown => {
    const entry = packages.get(name);
    if (!entry) return undefined;
    const versions: Record<string, unknown> = {};
    for (const [version, served] of entry.versions) {
      versions[version] = {
        ...served.manifest,
        dist: { tarball: `${url}${tarballPathOf(name, version).slice(1)}`, integrity: served.integrity, shasum: served.shasum },
      };
    }
    return { name, 'dist-tags': entry.tags, versions };
  };

  const server: Server = createServer((request, response) => {
    const path = decodeURIComponent(new URL(request.url ?? '/', 'http://registry').pathname);
    requests.push(`${request.method} ${path}`);
    const file = tarballs.get(path);
    if (file) {
      readFile(file).then(
        (bytes) => {
          response.writeHead(200, { 'content-type': 'application/octet-stream' });
          response.end(bytes);
        },
        () => {
          response.writeHead(500);
          response.end();
        },
      );
      return;
    }
    const document = packument(path.slice(1));
    if (document === undefined) {
      response.writeHead(404, { 'content-type': 'application/json' });
      response.end('{"error":"not found"}');
      return;
    }
    // `no-store` keeps the packument out of npm's cache. With `prefer-offline`, a cached packument
    // answers every later install in the run, so a fixture published after the first install
    // would read as a version that does not exist.
    response.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    response.end(JSON.stringify(document));
  });

  await new Promise<void>((resolvePromise) => server.listen(0, '127.0.0.1', resolvePromise));
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
  const npmrc = join(dir, 'npmrc');
  await writeFile(
    npmrc,
    [`@glw907:registry=${url}`, 'prefer-offline=true', 'audit=false', 'fund=false', 'update-notifier=false', ''].join(
      '\n',
    ),
  );

  function tarballPathOf(name: string, version: string): string {
    return `/-/tarballs/${name}/${version}.tgz`;
  }

  async function serve(packed: PackedPackage): Promise<void> {
    const bytes = await readFile(packed.tarball);
    const { name, version } = packed.manifest;
    const entry = packages.get(name) ?? { versions: new Map(), tags: {} };
    packages.set(name, entry);
    entry.versions.set(version, {
      manifest: packed.manifest,
      integrity: `sha512-${createHash('sha512').update(bytes).digest('base64')}`,
      shasum: createHash('sha1').update(bytes).digest('hex'),
    });
    tarballs.set(tarballPathOf(name, version), packed.tarball);
  }

  return {
    url,
    dir,
    npmrc,
    requests,
    env: (extra = {}) => childEnv(npmrc, extra),
    serve,
    async publish(fixture) {
      await serve(fixture.engine);
      await serve(fixture.dev);
    },
    tag(name, tag, version) {
      const entry = packages.get(name);
      if (!entry?.versions.has(version)) throw new Error(`${name}@${version} is not published to the test registry`);
      entry.tags[tag] = version;
    },
    tarballPath: tarballPathOf,
    async close() {
      server.closeAllConnections();
      await new Promise<void>((resolvePromise) => server.close(() => resolvePromise()));
      await rm(dir, { recursive: true, force: true });
    },
  };
}

