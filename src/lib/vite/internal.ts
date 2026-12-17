// cairn-cms: the cairnManifest Vite plugin and its shared write/verify/derive machinery. This
// module is NOT the public `/vite` entry (that is `./index.ts`, which re-exports only `cairnManifest`
// and `CairnManifestOptions`); it is the plugin's implementation plus the lower-level functions
// the cairn-manifest bin and its unit tests import by relative path, unreachable
// from the package's `@glw907/cairn-cms/vite` subpath. It owns a virtual module that runs
// import.meta.glob over src/content inside the app's Vite graph, builds the manifest with
// the engine builder, and either verifies it against the committed file or regenerates that file.
// Under `vite build` the verify runs in the plugin's buildStart hook, so a drift throws there and fails
// the build as a hard error, outside the prerender request lifecycle (where handleHttpError could
// downgrade it). It loads once per build through a nested Vite SSR server. Under `vite dev`, buildStart
// regenerates a stale manifest instead and the server starts. That load goes through the running dev
// server's SSR runner, because closing a nested server runs the site's plugins' closeServer hooks,
// and adapter-cloudflare's disposes the platform proxy the running server shares. Write mode produces
// the serialized manifest and its problems, which dev start and the cairn-manifest bin both apply.
import type { DevEnvironment, Plugin, PluginOption, UserConfig, ViteDevServer } from 'vite';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { resolveViteRoot } from './resolve-root.js';
import { parseManifest, formatManifest, diffManifests } from '../content/manifest.js';
import type { Manifest, ManifestProblem } from '../content/manifest.js';
import { formatManifestSummary, type ManifestReport } from './assemble.js';
import type { RolesDeclaration } from '../auth/roles.js';
import type { AiPosture } from '../content/types.js';
import { SITE_RECORD_FILE, readSiteRecord, readSiteRecordKeys, type SiteRecord } from '../site/record.js';

/**
 * The key the cairnManifest plugin stashes its options under, so the write path can read them off the
 *  plugin instance in the consumer's loaded config without re-parsing the config file.
 */
const CAIRN_OPTIONS = Symbol.for('cairn-cms.manifest-options');

/** A cairnManifest plugin instance with its options stashed for the write path to read. */
type CairnManifestPlugin = Plugin & { [CAIRN_OPTIONS]?: CairnManifestOptions };

/**
 * Options for {@link cairnManifest}.
 * @public
 */
export interface CairnManifestOptions {
  /** The module exporting the `cairn` adapter, app-root-absolute. */
  configModule: string;
}

const VIRTUAL_ID = 'virtual:cairn-manifest';
const RESOLVED_ID = '\0' + VIRTUAL_ID;

/** The virtual module the dev server loads to regenerate the manifest. */
const WRITE_VIRTUAL_ID = 'virtual:cairn-manifest/write';
const WRITE_RESOLVED_ID = '\0' + WRITE_VIRTUAL_ID;

/** The virtual module the dev server loads to read the adapter facts the site-facts check compares. */
const ADAPTER_FACTS_VIRTUAL_ID = 'virtual:cairn-manifest/adapter-facts';
const ADAPTER_FACTS_RESOLVED_ID = '\0' + ADAPTER_FACTS_VIRTUAL_ID;

/** The virtual module that hands `stock/site.ts` the site's adapter, site config, and record. */
const SITE_CONFIG_ID = 'virtual:site-config';
const SITE_CONFIG_RESOLVED_ID = '\0' + SITE_CONFIG_ID;

/** The committed manifest path, app-root-absolute. */
const DEFAULT_MANIFEST_PATH = '/src/content/.cairn/index.json';

/** The committed site-facts path, app-root-absolute. */
const DEFAULT_SITE_FACTS_PATH = '/src/content/.cairn/site-facts.json';

/** The committed site-facts path, app-root-relative, the form a join and a message read. */
const SITE_FACTS_REL_PATH = DEFAULT_SITE_FACTS_PATH.replace(/^\//, '');

/**
 * Build the virtual module source. In verify mode it throws on drift; in write mode it exports the
 *  serialized manifest and the build's problems, as JSON, as `result`. The module runs in the app
 *  graph, so its `import.meta.glob`, package, and `?raw` resolution is the build's.
 */
function virtualSource(opts: CairnManifestOptions, mode: 'verify' | 'write'): string {
  // In write mode the committed file may not exist yet, so do not import it.
  const committedImport = mode === 'verify' ? `import committed from ${JSON.stringify(DEFAULT_MANIFEST_PATH + '?raw')};` : '';
  // In verify mode, run verifyEntries and verifyReferences ahead of verifyManifest, inside the generated
  // source where the build is in scope, so a content fault reads as itself, not as a stale manifest
  // that regenerating would only hide. References have no prerender backstop, so this build gate is
  // their only integrity authority; neither check can move to the verifyManifestFromVite TS call site,
  // where `built` and `problems` do not exist (they live only in this evaluated string).
  const resultExpr =
    mode === 'write'
      ? 'JSON.stringify({ manifest: formatManifest(built), problems })'
      : '(verifyEntries(problems), verifyReferences(built), verifyManifest(built, committed, cairn), "ok")';
  return `
import { buildSiteManifest, formatManifest, verifyEntries, verifyManifest, verifyReferences } from '@glw907/cairn-cms/internal';
import { cairn } from ${JSON.stringify(opts.configModule)};
${committedImport}
const files = import.meta.glob('/src/content/**/*.md', { query: '?raw', import: 'default', eager: true });
const { manifest: built, problems } = buildSiteManifest(cairn, files);
export const result = ${resultExpr};
`;
}

/**
 * Evaluate a virtual module source inside the consumer's Vite resolution, then return the
 *  module's `result`. It reuses the consumer's loaded config (so the site's aliases, the config module,
 *  `import.meta.glob`, and `?raw` resolve exactly as the build does) and strips the cairnManifest
 *  plugin from the nested server's plugin list, so its buildStart never recurses. This runs at
 *  build time and in the bins, never in the request lifecycle.
 */
async function evalVirtual(source: string, root: string): Promise<string> {
  const vite = await importConsumerVite(root);
  // Load the consumer's real Vite config so the nested server inherits SvelteKit's resolution
  // (its import aliases, the app root, the ?raw and import.meta.glob handling). Drop cairnManifest
  // and the adapter's platform-proxy plugin from it, and add a plugin that serves only the given
  // virtual module source.
  const loaded = await vite.loadConfigFromFile({ command: 'build', mode: 'production' }, undefined, root);
  const inlineConfig = loaded?.config ?? {};
  const server = await vite.createServer({
    ...inlineConfig,
    root,
    configFile: false,
    logLevel: 'silent',
    server: { middlewareMode: true, hmr: false, watch: null },
    plugins: [...(await stripNestedServerPlugins(inlineConfig.plugins ?? [])), cairnVirtualOnly(source)],
  });
  try {
    return await importResult(vite, server.environments.ssr, VIRTUAL_ID);
  } finally {
    await server.close();
  }
}

/** Import the copy of Vite the site at `root` installs; see {@link resolveConsumerVite}. */
async function importConsumerVite(root: string): Promise<typeof import('vite')> {
  return (await import(pathToFileURL(resolveConsumerVite(root)).href)) as typeof import('vite');
}

/**
 * Import `id` through a dev environment and return the module's `result`. A runnable environment
 *  already carries a module runner; any other gets a throwaway server module runner, closed after
 *  the one import.
 */
async function importResult(vite: typeof import('vite'), env: DevEnvironment, id: string): Promise<string> {
  if (vite.isRunnableDevEnvironment(env)) {
    return ((await env.runner.import(id)) as { result: string }).result;
  }
  const runner = vite.createServerModuleRunner(env);
  try {
    return ((await runner.import(id)) as { result: string }).result;
  } finally {
    await runner.close();
  }
}

/**
 * Load a virtual module the cairnManifest plugin serves through the running dev server's SSR
 *  module runner and return its `result`. No second server is created or closed, so the site's
 *  plugins (the adapter's shared platform proxy among them) see only the one server they set up.
 *  An SSR environment that is not runnable in Node falls back to the nested server the build uses,
 *  evaluating `source`.
 */
async function loadFromDevServer(server: ViteDevServer, id: string, source: string, root: string): Promise<string> {
  const vite = await importConsumerVite(root);
  const ssr = server.environments.ssr;
  if (vite.isRunnableDevEnvironment(ssr)) {
    return ((await ssr.runner.import(id)) as { result: string }).result;
  }
  return evalVirtual(source, root);
}

/**
 * The entry file of the Vite package the site at `root` installs. The nested verify server is built
 *  from that copy, the one the site's SvelteKit plugin imported: SvelteKit checks the server's SSR
 *  environment with an `instanceof` against its Vite module, so a server built from another
 *  copy (the engine's, when the engine is linked into the site rather than installed) fails
 *  the check.
 */
export function resolveConsumerVite(root: string): string {
  return createRequire(join(root, 'package.json')).resolve('vite');
}

/**
 * The plugins a nested verify server must not carry: the cairnManifest plugin, whose buildStart
 *  would recurse, and adapter-cloudflare's virtual-workers plugin, whose configureServer starts a
 *  platform proxy (a workerd process) the verify never reads. Adapter-cloudflare 8 and 9 give that
 *  plugin the same name; a site may run either, since the engine sets no peer range on the adapter.
 */
// WATCH: stripping 'cairn-manifest' also drops its `config` hook, so the nested server does not
// define __CAIRN_DEV_BUILD__. That is harmless while nothing in the config module's graph reads the
// global; revisit if one does. The `ssr.noExternal` half of the hook is restored by cairnVirtualOnly.
const NESTED_SERVER_STRIPPED = new Set([
  'cairn-manifest',
  'vite-plugin-sveltekit-adapter-cloudflare-virtual-workers-module',
]);

/**
 * True for any plugin object the nested verify server drops. The consumer's plugin list may nest
 *  arrays and hold falsy slots, so guard the shape.
 */
function isNestedServerStripped(p: unknown): boolean {
  if (!p || typeof p !== 'object' || !('name' in p)) return false;
  const { name } = p as { name?: unknown };
  return typeof name === 'string' && NESTED_SERVER_STRIPPED.has(name);
}

/**
 * Flatten the consumer's plugins option and drop every plugin in the nested server's strip set at
 *  any nesting depth. Vite supports (and flattens) nested and promised plugin arrays: a shared preset
 *  can nest cairnManifest in a sub-array, and the adapter's plugins arrive inside the promise
 *  `sveltekit()` returns, so a flat single-level filter would let either survive into the nested
 *  server. Falsy slots pass through, which Vite tolerates.
 */
export async function stripNestedServerPlugins(plugins: PluginOption): Promise<PluginOption[]> {
  const resolved = await plugins;
  if (Array.isArray(resolved)) {
    return (await Promise.all(resolved.map(stripNestedServerPlugins))).flat();
  }
  if (isNestedServerStripped(resolved)) return [];
  return [resolved];
}

/**
 * Verify the committed manifest against the corpus by evaluating the verify module in a nested
 *  server, throwing on drift. Only a build verifies: a dev start regenerates instead.
 */
export async function verifyManifestFromVite(opts: CairnManifestOptions, root: string): Promise<void> {
  await evalVirtual(virtualSource(opts, 'verify'), root);
}

/** A regenerated manifest, serialized and ready to write, with the problems its build met. */
export interface BuiltManifest {
  /** The canonical serialized manifest. */
  manifest: string;
  /** The entries the build found wrong, in build order. */
  problems: ManifestProblem[];
}

/**
 * Regenerate the serialized manifest from the corpus in a Vite context, sharing the build's
 *  resolution. Given a running dev server, it loads the write module the plugin serves there;
 *  otherwise it evaluates the module in a nested server.
 */
export async function buildManifestFromVite(
  opts: CairnManifestOptions,
  root: string,
  server?: ViteDevServer,
): Promise<BuiltManifest> {
  const source = virtualSource(opts, 'write');
  const raw = server
    ? await loadFromDevServer(server, WRITE_VIRTUAL_ID, source, root)
    : await evalVirtual(source, root);
  return JSON.parse(raw) as BuiltManifest;
}

/**
 * The packages Vite must process rather than externalize: the engine ships `.svelte` and TS source,
 *  and the dev backend ships JavaScript importing `cloudflare:workers`, a scheme Node's loader
 *  rejects. Vite's `mergeConfig` concatenates array values, so a site's own list is kept.
 */
const CAIRN_NO_EXTERNAL = ['@glw907/cairn-cms', '@glw907/cairn-cms-dev'];

/** The config both the plugin and the nested verify server contribute. */
const CAIRN_SSR_CONFIG = { ssr: { noExternal: CAIRN_NO_EXTERNAL } };

/**
 * The installed engine's root, which the dev server must be allowed to read. SvelteKit allows the
 * workspace's `node_modules`, which holds a registry install, but an engine linked from a checkout
 * (a `file:` dependency) resolves outside it, and the dev server refuses its client files.
 */
function engineRoot(): string {
  enginePackageRoot ??= dirname(createRequire(import.meta.url).resolve('@glw907/cairn-cms/package.json'));
  return enginePackageRoot;
}
let enginePackageRoot: string | undefined;

/** The global the dev-backend gate reads at every call site, defined by the plugin's `config` hook. */
const DEV_BUILD_DEFINE = '__CAIRN_DEV_BUILD__';

/**
 * Whether a build opts in to the dev backend with `VITE_CAIRN_E2E=1`, read the way Vite reads its
 *  env: the process env plus `.env`, `.env.local`, `.env.<mode>`, and `.env.<mode>.local` in the
 *  working directory. It loads the site's Vite, so the engine never imports a second copy.
 */
async function e2eFlagSet(mode: string): Promise<boolean> {
  const root = process.cwd();
  const vite = await importConsumerVite(root);
  return vite.loadEnv(mode, root, 'VITE_').VITE_CAIRN_E2E === '1';
}

/**
 * The cairnManifest plugin. It serves its virtual modules to the app graph and evaluates them in
 *  buildStart, so a manifest or site-facts drift fails the build. Under `vite dev` it regenerates a
 *  stale manifest once and the server starts; a stale `site-facts.json` still fails the dev start.
 * @remarks
 * The build's verify also runs `verifyReferences`, so a published `reference` field naming a missing
 * entry fails the build too. A missing `site-facts.json` only warns; a stale one fails the build the
 * way a drifted manifest does. Regenerate the manifest with the `cairn-manifest` bin.
 *
 * A dev start that rewrites the manifest, or finds an invalid entry, warns one line beginning
 * `cairn-manifest: regenerated`. It runs no verify and never rewrites on a hot update.
 *
 * Its `config` hook defines `__CAIRN_DEV_BUILD__`: `true` under `vite dev` and in a build with
 * `VITE_CAIRN_E2E=1` (read from the process env and the working directory's `.env` files), `false`
 * otherwise, so a guarded dev-backend branch folds out of a deployed Worker. A `define` the site
 * already sets for the name wins. The hook also adds `@glw907/cairn-cms` and `@glw907/cairn-cms-dev`
 * to `ssr.noExternal`, merged with any list the site sets, so a site's config names neither. Under
 * `vite dev` it also adds the engine's own root to `server.fs.allow`, so the dev server can read an
 * engine linked from a checkout, which resolves outside the site's `node_modules`.
 *
 * Beside the content manifest it verifies `site-facts.json` in `buildStart`, on every build. The
 * file carries `version` (always `1`) and, omitted when the adapter declares none, `mediaBucketBinding`
 * (`cairn.media.bucketBinding`), `roles` (`cairn.roles`) and `aiPosture` (`cairn.aiPosture`): the
 * values a non-Node reader cannot read, since only Node can evaluate the adapter through Vite. The
 * backend owner and repo and the email `from` never appear in it. Three outcomes follow. A missing
 * file is not drift: the build proceeds with one warning naming `npx cairn-manifest`, since no
 * site's `build` script runs that command. A present file that no longer matches the adapter fails
 * the build with the same fix. If the adapter throws while the facts are derived, the check is
 * skipped with one warning naming the file and the message; the manifest verify just before it
 * loads the same adapter, so an adapter that cannot load at all still fails the build there. Run
 * `npx cairn-manifest` after editing the adapter's media, roles, or AI posture, and commit the result.
 *
 * Before either check, `buildStart` validates the site's `cairn-site.json` against
 * `schema/cairn-site-1.schema.json` and fails with one line naming the first field at fault. A record
 * whose `theme` names a folder the installed package's `src/lib/themes` lacks fails the same way. A
 * site with no record skips the check.
 *
 * The plugin also serves `virtual:site-config`, only to a module at `stock/site.ts` (or its built
 * `stock/site.js`); any other importer fails with one line that names it. The module re-exports
 * `cairn` and `siteConfig` from `configModule` and exports each top-level key of `cairn-site.json`
 * by name, `undefined` where the record leaves one out, so a chunk carries only the keys it imports.
 * The record check fills `theme` with `waymark` when the record leaves it out.
 * A site with no record fails to load it with one line.
 * @public
 */
export function cairnManifest(opts: CairnManifestOptions): Plugin {
  let root = process.cwd();
  // Set only under `vite dev`: Vite calls configureServer for a dev server and never for a build.
  let devServer: ViteDevServer | undefined;
  // The build's one verify. SvelteKit shares this plugin instance across the build environments, and
  // buildStart fires once for each, so every environment after the first awaits the same result.
  let buildChecks: Promise<StartChecks> | undefined;
  const plugin: CairnManifestPlugin = {
    name: 'cairn-manifest',
    // Supplies `__CAIRN_DEV_BUILD__`, the build-time half of the dev-backend gate (a handle that
    // mints owner sessions must never compile into a deployed Worker). Vite substitutes the name as
    // a literal into each module that reads it, so each guarded branch folds where it is written.
    // A define the site already set wins in either plugin order: Vite merges a hook's result over
    // the config so far, so the hook leaves the define out once the name is present. The hook starts no
    // nested server, only reads the flag through the site's `loadEnv`.
    async config(config, { command, mode }) {
      const result: UserConfig = { ...CAIRN_SSR_CONFIG };
      if (command === 'serve') result.server = { fs: { allow: [engineRoot()] } };
      if (!(config.define && DEV_BUILD_DEFINE in config.define)) {
        const flagged = command === 'serve' || (await e2eFlagSet(mode));
        result.define = { [DEV_BUILD_DEFINE]: JSON.stringify(flagged) };
      }
      return result;
    },
    configResolved(config) {
      // Capture the resolved app root so the nested server loads the same config the build did.
      root = config.root;
    },
    configureServer(server) {
      devServer = server;
    },
    resolveId(id, importer) {
      if (id === WRITE_VIRTUAL_ID) return WRITE_RESOLVED_ID;
      if (id === ADAPTER_FACTS_VIRTUAL_ID) return ADAPTER_FACTS_RESOLVED_ID;
      if (id === SITE_CONFIG_ID) {
        // One module reads the site's config, so every stock loader shares one reading of it.
        if (importer !== undefined && isStockSiteImporter(importer)) return SITE_CONFIG_RESOLVED_ID;
        this.error(`${SITE_CONFIG_ID}: only stock/site.ts may import it, not ${importer ?? 'an entry point'}`);
      }
    },
    load(id) {
      if (id === WRITE_RESOLVED_ID) return virtualSource(opts, 'write');
      if (id === ADAPTER_FACTS_RESOLVED_ID) return adapterFactsSource(opts);
      if (id === SITE_CONFIG_RESOLVED_ID) {
        // Watched before any refusal, so a record added or fixed later reloads the module in dev.
        this.addWatchFile(join(root, SITE_RECORD_FILE));
        const read = readSiteRecord(root);
        if (read === undefined) this.error(`${SITE_CONFIG_ID}: no ${SITE_RECORD_FILE} at ${root}`);
        if ('problem' in read) this.error(read.problem);
        return siteConfigSource(opts, read.record);
      }
    },
    // Runs once per build environment and once per dev server start. A build verifies through a
    // nested SSR server, once for all its environments; a dev server regenerates through itself, once
    // every configureServer hook (the adapter's platform proxy setup among them) has finished.
    async buildStart() {
      // The record check runs first, so a broken record fails with its own line before the nested
      // server loads the config module that imports it.
      const record = readSiteRecord(root);
      if (record !== undefined && 'problem' in record) this.error(record.problem);
      const checks = devServer
        ? await runDevStartChecks(opts, root, devServer)
        : await (buildChecks ??= runStartChecks(opts, root));
      if ('manifestError' in checks) this.error(checks.manifestError);
      if (checks.stampWarning) this.warn(checks.stampWarning);
      if (checks.regenerated) this.warn(checks.regenerated);
      if (checks.siteFacts.status === 'absent') {
        this.warn(siteFactsAbsentWarning(SITE_FACTS_REL_PATH));
      } else if (checks.siteFacts.status === 'skipped') {
        this.warn(checks.siteFacts.message);
      } else if (checks.siteFacts.status === 'stale') {
        this.error(checks.siteFacts.message);
      }
    },
    // A watch-mode rebuild follows a change, so it verifies afresh rather than reusing the first.
    watchChange() {
      buildChecks = undefined;
    },
  };
  // Stash the options on the instance so the cairn-manifest bin's writeManifest can read the config
  // module off the plugin in the consumer's loaded config, sharing exactly the options the build
  // verifies with.
  plugin[CAIRN_OPTIONS] = opts;
  return plugin;
}

/** True for `stock/site.ts` or its built `stock/site.js`, with any query Vite appends. */
function isStockSiteImporter(importer: string): boolean {
  return /(^|[\\/])stock[\\/]site\.[jt]s$/.test(importer.replace(/\?.*$/, ''));
}

/**
 * The `virtual:site-config` source: the adapter and site config the config module exports, and each
 *  top-level key of the record by name, so a chunk carries only the keys it imports. A key the
 *  record leaves out is exported as `undefined`, so an import of it still resolves.
 */
function siteConfigSource(opts: CairnManifestOptions, record: SiteRecord): string {
  // The keys come from the schema, so the record is read by name rather than through its type.
  const values = record as unknown as Record<string, unknown>;
  const keys = readSiteRecordKeys().map(
    (key) => `export const ${key} = ${JSON.stringify(values[key]) ?? 'undefined'};`,
  );
  return [`export { cairn, siteConfig } from ${JSON.stringify(opts.configModule)};`, ...keys, ''].join('\n');
}

/**
 * What the plugin's start checks found: the manifest's error message, or the site-facts outcome and,
 *  under dev, the line to warn when the regeneration has something to say.
 */
type StartChecks =
  | { manifestError: string }
  | { siteFacts: SiteFactsCheck; regenerated?: string; stampWarning?: string };

/**
 * Run the manifest verify and, when it passes, the site-facts check, through a nested server. A
 *  drift is returned rather than thrown, so a memoized run reports to every buildStart that awaits it.
 */
async function runStartChecks(opts: CairnManifestOptions, root: string): Promise<StartChecks> {
  try {
    await verifyManifestFromVite(opts, root);
  } catch (err) {
    return { manifestError: err instanceof Error ? err.message : String(err) };
  }
  return { siteFacts: await checkSiteFacts(opts, root) };
}

/**
 * Regenerate the manifest through the running dev server and, when that succeeds, check the site
 *  facts. No verify runs: a dev start repairs a stale manifest rather than refusing it. The site-facts
 *  check stays strict, since the regeneration covers only the manifest.
 */
async function runDevStartChecks(opts: CairnManifestOptions, root: string, server: ViteDevServer): Promise<StartChecks> {
  let report: AppliedManifest;
  try {
    report = await applyManifest(root, await buildManifestFromVite(opts, root, server), { hold: true });
  } catch (err) {
    return { manifestError: err instanceof Error ? err.message : String(err) };
  }
  const siteFacts = await checkSiteFacts(opts, root, server);
  const regenerated =
    report.written || report.problems.length > 0
      ? `cairn-manifest: ${report.held ? 'held' : 'regenerated'} ${formatManifestSummary(report)}`
      : undefined;
  return { siteFacts, regenerated, stampWarning: report.warning };
}

/**
 * Locate the consumer's Vite config from `cwd` and pair the cairnManifest options it wires with the
 *  authoritative Vite root, so a configured `root` or a non-root cwd resolves identically for every
 *  bin write.
 * @throws When no Vite config is found, or the one found wires no cairnManifest plugin.
 */
async function loadCairnBuild(cwd: string): Promise<{ opts: CairnManifestOptions; root: string }> {
  const { loadConfigFromFile } = await import('vite');
  const loaded = await loadConfigFromFile({ command: 'build', mode: 'production' }, undefined, cwd);
  if (!loaded) {
    throw new Error(`cairn-manifest: no Vite config found in ${cwd}. Run it from the project root.`);
  }
  const opts = findCairnOptions(loaded.config.plugins);
  if (!opts) {
    throw new Error(
      'cairn-manifest: the Vite config has no cairnManifest() plugin. Add it so the bin shares the build options.',
    );
  }
  return { opts, root: resolveViteRoot(loaded, cwd) };
}

/**
 * Regenerate the committed manifest from the consumer's corpus and apply it under the Vite root
 *  {@link loadCairnBuild} derives, evaluating the write-mode virtual module through the build's
 *  resolution. The cairn-manifest bin calls this; it is exported so the write logic is testable
 *  apart from the CLI shell.
 */
export async function writeManifest(cwd: string = process.cwd()): Promise<AppliedManifest> {
  const { opts, root } = await loadCairnBuild(cwd);
  return applyManifest(root, await buildManifestFromVite(opts, root));
}

/**
 * A {@link ManifestReport} with the warning the publish-stamp merge raised, for the caller to print.
 *  The warning is set when the committed file would not parse and its stamps were not carried.
 */
export type AppliedManifest = ManifestReport & { warning?: string };

/**
 * Bring the committed manifest up to date with a regenerated one, writing only when the bytes differ.
 *  With `hold` set, the write is withheld when a committed row with a publish stamp is absent from the
 *  rebuild and a problem names it: an invalid entry gets no row, so writing would drop its stamp. A
 *  bad filename or a dead link keeps its row, so it never holds.
 */
async function applyManifest(root: string, built: BuiltManifest, opts: { hold?: boolean } = {}): Promise<AppliedManifest> {
  // The manifest path is app-root-absolute (a leading slash relative to the project), so resolve it
  // against the Vite root, not the filesystem root or the config-search cwd.
  const outPath = join(root, DEFAULT_MANIFEST_PATH.replace(/^\//, ''));
  const committed = await readFile(outPath, 'utf8').catch(() => null);
  // The rebuild derives every row from a content file, and publishedAt is manifest-owned, so merge
  // the committed stamps back in before writing. Without this, regenerating would clear every one.
  if (opts.hold && committed !== null && droppedPublished(built, committed)) {
    const kept = parseManifest(committed);
    return { entries: kept.entries.length, changed: 0, written: false, problems: built.problems, held: true };
  }
  const { manifest: next, warning } = carryPublishStamps(built.manifest, committed);
  const written = next !== committed;
  if (written) {
    await mkdir(dirname(outPath), { recursive: true });
    await writeFile(outPath, next);
  }
  const manifest = parseManifest(next);
  return {
    entries: manifest.entries.length,
    changed: countChanged(manifest, committed),
    written,
    problems: built.problems,
    ...(warning !== undefined && { warning }),
  };
}

/** Whether a stamped committed row is absent from the rebuild and a problem names it. */
function droppedPublished(built: BuiltManifest, committedRaw: string): boolean {
  try {
    const rebuilt = new Set(parseManifest(built.manifest).entries.map((e) => `${e.concept}/${e.id}`));
    const named = new Set(built.problems.map((p) => `${p.concept}/${p.id}`));
    return parseManifest(committedRaw).entries.some((e) => {
      const key = `${e.concept}/${e.id}`;
      return e.publishedAt && !rebuilt.has(key) && named.has(key);
    });
  } catch {
    return false;
  }
}

/**
 * Count the rows `next` adds, removes, or alters against the committed file's contents. A file that
 *  is absent or will not parse counts every row of `next` as changed.
 */
function countChanged(next: Manifest, committedRaw: string | null): number {
  let committed: Manifest;
  try {
    committed = parseManifest(committedRaw ?? '');
  } catch {
    return next.entries.length;
  }
  const { added, removed, changed } = diffManifests(next, committed);
  return added.length + removed.length + changed.length;
}

/**
 * Regenerate the committed `site-facts.json` from the consumer's adapter and write it to the
 *  default site-facts path when its bytes differ, sharing the manifest bin's config discovery and
 *  root derivation so the file always tracks the exact adapter the build verifies against.
 * @returns Whether the file's bytes changed.
 */
export async function writeSiteFacts(cwd: string = process.cwd()): Promise<boolean> {
  const { opts, root } = await loadCairnBuild(cwd);
  const serialized = await buildSiteFactsFromVite(opts, root);
  const outPath = join(root, SITE_FACTS_REL_PATH);
  const committed = await readFile(outPath, 'utf8').catch(() => null);
  if (serialized === committed) return false;
  await mkdir(dirname(outPath), { recursive: true });
  await writeFile(outPath, serialized);
  return true;
}

/**
 * Merge the committed manifest's first-publish stamps into a freshly built one, matched on concept
 *  and id, and return the canonical serialized result. `committedRaw` is the file's current contents,
 *  or null when none exists yet.
 *
 * Only `publishedAt` carries over, and only onto an entry the rebuild still produces, so a deleted
 *  entry's stamp does not come back. A committed file that will not parse degrades to the built
 *  output with a `warning` rather than throwing: regenerating is how a site repairs a corrupt
 *  manifest, so throwing here would leave it with no way out. The caller prints the warning, the
 *  plugin through Vite and the command on its own stream.
 */
export function carryPublishStamps(
  builtSerialized: string,
  committedRaw: string | null
): { manifest: string; warning?: string } {
  if (committedRaw === null) return { manifest: builtSerialized };
  const stamps = new Map<string, string>();
  try {
    for (const e of parseManifest(committedRaw).entries) {
      if (e.publishedAt) stamps.set(`${e.concept}/${e.id}`, e.publishedAt);
    }
  } catch {
    return {
      manifest: builtSerialized,
      warning: 'cairn-manifest: the committed manifest could not be read, so publish stamps were not carried forward.',
    };
  }
  if (stamps.size === 0) return { manifest: builtSerialized };
  const built = parseManifest(builtSerialized);
  return {
    manifest: formatManifest({
      version: 1,
      entries: built.entries.map((e) => {
        const publishedAt = stamps.get(`${e.concept}/${e.id}`);
        return publishedAt ? { ...e, publishedAt } : e;
      }),
    }),
  };
}

/**
 * Walk a Vite plugins option (which may nest arrays, hold falsy slots, or be a thenable) and return
 *  the stashed cairnManifest options from the first matching plugin, or null if there is none.
 */
function findCairnOptions(plugins: unknown): CairnManifestOptions | null {
  if (!plugins) return null;
  if (Array.isArray(plugins)) {
    for (const p of plugins) {
      const found = findCairnOptions(p);
      if (found) return found;
    }
    return null;
  }
  if (typeof plugins === 'object' && CAIRN_OPTIONS in plugins) {
    return (plugins as CairnManifestPlugin)[CAIRN_OPTIONS] ?? null;
  }
  return null;
}

/**
 * A minimal plugin that serves only the given virtual module source, for the nested SSR load. It
 *  carries no buildStart, so the nested server never recurses into the verify.
 */
function cairnVirtualOnly(source: string): Plugin {
  return {
    name: 'cairn-manifest-virtual',
    // The stripped cairnManifest plugin took its config hook with it; Vite merges this the same way.
    config: () => CAIRN_SSR_CONFIG,
    resolveId(id) {
      if (id === VIRTUAL_ID) return RESOLVED_ID;
    },
    load(id) {
      if (id === RESOLVED_ID) return source;
    },
  };
}

/** The facts the site-facts writer derives off the consumer's adapter. */
export interface AdapterFacts {
  /**
   * `cairn.media.bucketBinding`, the media R2 binding name; undefined when the adapter declares no
   *  media.
   */
  mediaBucketBinding?: string;
  /** `cairn.roles`, the site's declared role vocabulary; undefined for a zero-config site. */
  roles?: RolesDeclaration;
  /**
   * `cairn.aiPosture`, the site's stated stance toward AI training crawlers; undefined when the
   *  site states no posture.
   */
  aiPosture?: AiPosture;
}

/**
 * Build the virtual module that reads only the adapter facts {@link AdapterFacts} carries. It
 *  imports the configured config module and exports the media `bucketBinding`, `roles`, and
 *  `aiPosture` as JSON, so nothing else of the adapter (least of all a secret) crosses the
 *  boundary.
 */
function adapterFactsSource(opts: CairnManifestOptions): string {
  return `
import { cairn } from ${JSON.stringify(opts.configModule)};
const media = cairn?.media ?? {};
const roles = cairn?.roles;
const aiPosture = cairn?.aiPosture;
const facts = {};
if (typeof media.bucketBinding === 'string') facts.mediaBucketBinding = media.bucketBinding;
if (roles && typeof roles === 'object') facts.roles = roles;
if (typeof aiPosture === 'string') facts.aiPosture = aiPosture;
export const result = JSON.stringify(facts);
`;
}

/**
 * Validate the JSON an evaluated `adapterFactsSource` module exports into the typed
 *  {@link AdapterFacts} shape, dropping any field of the wrong runtime type.
 */
function parseAdapterFacts(raw: string): AdapterFacts {
  const parsed = JSON.parse(raw) as Record<string, unknown>;
  const facts: AdapterFacts = {};
  if (typeof parsed.mediaBucketBinding === 'string') facts.mediaBucketBinding = parsed.mediaBucketBinding;
  if (parsed.roles !== undefined && typeof parsed.roles === 'object' && parsed.roles !== null) {
    facts.roles = parsed.roles as RolesDeclaration;
  }
  if (parsed.aiPosture === 'invite' || parsed.aiPosture === 'decline') {
    facts.aiPosture = parsed.aiPosture;
  }
  return facts;
}

/**
 * Serialize the `site-facts.json` contract deterministically: `version` first, each of the three
 *  adapter-derived fields omitted when the adapter declares none rather than written as null, one
 *  stable key order, one trailing newline, so the build-time verify compares byte-for-byte with no
 *  normalization. `owner`, `repo`, and `from` are never accepted here: the file carries only what a
 *  non-Node reader (which cannot evaluate a site's adapter) needs.
 */
export function formatSiteFacts(facts: AdapterFacts): string {
  const out: { version: 1; mediaBucketBinding?: string; roles?: RolesDeclaration; aiPosture?: AiPosture } = {
    version: 1,
  };
  if (facts.mediaBucketBinding !== undefined) out.mediaBucketBinding = facts.mediaBucketBinding;
  if (facts.roles !== undefined) out.roles = facts.roles;
  if (facts.aiPosture !== undefined) out.aiPosture = facts.aiPosture;
  return `${JSON.stringify(out, null, 2)}\n`;
}

/**
 * Derive the current `site-facts.json` contents from the consumer's adapter, evaluated through the
 *  build's Vite resolution: the running dev server when one is given, a nested server otherwise.
 */
export async function buildSiteFactsFromVite(
  opts: CairnManifestOptions,
  root: string,
  server?: ViteDevServer,
): Promise<string> {
  const source = adapterFactsSource(opts);
  const raw = server
    ? await loadFromDevServer(server, ADAPTER_FACTS_VIRTUAL_ID, source, root)
    : await evalVirtual(source, root);
  return formatSiteFacts(parseAdapterFacts(raw));
}

/**
 * Build the build-log warning `checkSiteFacts` reports once when the committed file at `path` (the
 *  default site-facts path, app-root-relative for display) does not exist yet.
 */
export function siteFactsAbsentWarning(path: string): string {
  return `cairn-cms: ${path} is missing. Run \`npx cairn-manifest\` to create it.`;
}

/**
 * The four outcomes {@link checkSiteFacts} distinguishes: current, not yet created, drifted, or not
 *  checked because the derivation threw (`message` is the warning to report).
 */
export type SiteFactsCheck =
  | { status: 'ok' }
  | { status: 'absent' }
  | { status: 'stale'; message: string }
  | { status: 'skipped'; message: string };

/**
 * Check the committed `site-facts.json` against the adapter, without importing the committed file
 *  into the app graph (unlike the manifest's `?raw` import, which would throw at buildStart on
 *  every site that has not yet run the bin). An absent file is not drift: no site commits one until
 *  it runs `cairn-manifest`, and no site's `build` script runs that bin, so a fresh install or an
 *  upgrading consumer must still build. A present file that no longer matches the adapter is drift
 *  and fails the build in the manifest's shape. A derivation failure (the adapter throwing for a
 *  reason unrelated to these three fields) reports `skipped` rather than stale, and the build warns
 *  once and continues: the manifest verify immediately before this check already evaluates the same
 *  config module and is the build's real gate on an adapter that cannot load at all, so failing this
 *  specific comparison for an unrelated reason would be a false positive, not a real site-facts
 *  drift. The warning keeps the unchecked file visible.
 */
export async function checkSiteFacts(
  opts: CairnManifestOptions,
  root: string,
  server?: ViteDevServer,
): Promise<SiteFactsCheck> {
  const relPath = SITE_FACTS_REL_PATH;
  const committed = await readFile(join(root, relPath), 'utf8').catch(() => null);
  if (committed === null) return { status: 'absent' };
  let expected: string;
  try {
    expected = await buildSiteFactsFromVite(opts, root, server);
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    return {
      status: 'skipped',
      message: `cairn-cms: the ${relPath} check was skipped: the site facts could not be derived from the adapter (${reason}).`,
    };
  }
  if (expected === committed) return { status: 'ok' };
  return {
    status: 'stale',
    message:
      `cairn-cms: ${relPath} is stale: the committed file does not match the adapter.\n` +
      'Run `npx cairn-manifest` and commit the result.',
  };
}
