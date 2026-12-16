// cairn-cms: CairnError stays closed to site code. A site narrows on an error's conditionId and never
// builds one. No path in the built package's exports may hand out the constructor under any name.
// The test loads every export target in dist, wildcard paths included, through one Vite SSR server
// with the Svelte plugin. Several barrels reach a component, and the unit project has no plugin for
// one. Every module shares the server's graph, so a leaked value is the very same object. The test
// needs dist and fails when the package has not been built.
import { afterAll, beforeAll, describe, it, expect } from 'vitest';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve, sep } from 'node:path';
import type { ViteDevServer } from 'vite';

const ROOT = process.cwd();
const ERROR_MODULE = resolve(ROOT, 'dist/diagnostics/error.js');
const FIXTURE = resolve(ROOT, 'src/tests/unit/fixtures/cairn-error-reexport.js');

let server: ViteDevServer;
let cacheDir: string;

beforeAll(async () => {
  const { createServer } = await import('vite');
  const { svelte } = await import('@sveltejs/vite-plugin-svelte');
  cacheDir = mkdtempSync(join(tmpdir(), 'cairn-error-closed-'));
  server = await createServer({
    root: ROOT,
    configFile: false,
    logLevel: 'silent',
    appType: 'custom',
    clearScreen: false,
    cacheDir,
    plugins: [svelte()],
    resolve: {
      // A kit app supplies these modules; the stubs are the ones the unit and component projects alias.
      // WATCH: this map copies vitest.config.ts's aliases, so a renamed or added stub changes both.
      alias: {
        '$app/env': resolve(ROOT, 'src/tests/_app-env.ts'),
        '$app/forms': resolve(ROOT, 'src/tests/component/_app-forms.ts'),
        '$app/navigation': resolve(ROOT, 'src/tests/component/_app-navigation.ts'),
        '$app/state': resolve(ROOT, 'src/tests/component/_app-state.ts'),
        'cloudflare:workers': resolve(ROOT, 'src/tests/helpers/cloudflare-workers-fake.ts'),
        'virtual:site-config': resolve(ROOT, 'src/tests/helpers/site-config.ts'),
      },
    },
    // A site's cairnManifest() plugin defines this for every module, and `stock/hooks` reads it.
    define: { __CAIRN_DEV_BUILD__: 'false' },
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true, include: [] },
  });
}, 60_000);

afterAll(async () => {
  await server?.close();
  if (cacheDir) rmSync(cacheDir, { recursive: true, force: true });
});

/** The built constructor, after a check that dist exists. */
async function builtConstructor(): Promise<unknown> {
  expect(existsSync(ERROR_MODULE), 'missing dist/diagnostics/error.js; run "npm run package" first').toBe(true);
  const mod = (await server.ssrLoadModule(ERROR_MODULE)) as { CairnError?: unknown };
  expect(typeof mod.CairnError).toBe('function');
  return mod.CairnError;
}

/** The names under which a module's exports hold a value. */
function namesHolding(mod: Record<string, unknown>, value: unknown): string[] {
  return Object.keys(mod).filter((name) => mod[name] === value);
}

/** Every file under a directory, as absolute paths. */
function filesUnder(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? filesUnder(join(dir, entry.name)) : [join(dir, entry.name)],
  );
}

/** The script targets one export value names, by condition, skipping a type declaration. */
function scriptTargets(value: unknown): { condition: string; target: string }[] {
  if (typeof value === 'string') return value.endsWith('.js') ? [{ condition: 'default', target: value }] : [];
  if (!value || typeof value !== 'object') return [];
  return Object.entries(value as Record<string, unknown>).flatMap(([condition, inner]) =>
    condition === 'types' ? [] : scriptTargets(inner).map((t) => ({ ...t, condition })),
  );
}

/** Each built file an export path reaches, once per file, with a wildcard path expanded over dist. */
function exportFiles(): { path: string; condition: string; file: string }[] {
  const pkg = JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf8')) as { exports: Record<string, unknown> };
  const all = Object.entries(pkg.exports).flatMap(([path, value]) =>
    scriptTargets(value).flatMap(({ condition, target }) => {
      const absolute = resolve(ROOT, target);
      if (!target.includes('*')) return [{ path, condition, file: absolute }];
      const [before, after] = absolute.split('*');
      return filesUnder(dirname(before))
        .filter((file) => file.startsWith(before) && file.endsWith(after))
        .map((file) => ({ path: path.replace('*', file.slice(before.length, file.length - after.length)), condition, file }));
    }),
  );
  return [...new Map(all.reverse().map((entry) => [entry.file, entry])).values()].reverse();
}

describe('CairnError stays closed to site code (run npm run package first)', () => {
  it('exports the CairnError constructor from no package path', async () => {
    const ctor = await builtConstructor();
    const targets = exportFiles();
    expect(targets.length).toBeGreaterThan(15);
    // The stock modules ship under a wildcard path, so the list must reach them, not only the barrels.
    expect(targets.map((target) => target.path)).toContain('./stock/site');
    const leaks: string[] = [];
    const unloaded: string[] = [];
    for (const { path, condition, file } of targets) {
      let mod: Record<string, unknown>;
      try {
        mod = (await server.ssrLoadModule(file)) as Record<string, unknown>;
      } catch (error) {
        // A browser stub throws on import by design; it exports nothing, so it can leak nothing.
        if (condition !== 'browser') unloaded.push(`${path} (${relative(ROOT, file).split(sep).join('/')}): ${String(error)}`);
        continue;
      }
      for (const name of namesHolding(mod, ctor)) leaks.push(`${path} exports it as ${name}`);
    }
    expect(unloaded).toEqual([]);
    expect(leaks).toEqual([]);
  }, 60_000);

  it('flags a module that re-exports the built CairnError constructor', async () => {
    const ctor = await builtConstructor();
    const mod = (await server.ssrLoadModule(FIXTURE)) as Record<string, unknown>;
    expect(namesHolding(mod, ctor)).toEqual(['SiteFailure']);
  });
});
