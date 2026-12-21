// cairn-cms: the one reader of a site's `cloudflare.config.ts`. The file is TypeScript and may be a
// function. Only Cloudflare's loader evaluates it. That loader ships in `@cloudflare/config`, and a
// site has it only as a dependency of `cf`. The reader finds `cf` from the site's root and the loader
// from `cf`, and the engine depends on neither. It imports the loader by the package's file path,
// `dist/index.mjs`, so a release of `@cloudflare/config` that moves the file breaks this one module,
// and the reader's tests fail first. The Node modules load inside the function: the `./internal`
// entry re-exports this, and a Worker bundles that entry.
import { CairnError } from '../diagnostics/error.js';

/** One binding the config declares, by the name the Worker reads it under. */
export interface CloudflareBinding {
  /** The name on the Worker's `env`, such as `MEDIA_BUCKET`. */
  binding: string;
  /** The loader's binding type, such as `r2`, `d1`, `secret`, or `send-email`. */
  kind: string;
  /** The Cloudflare resource's name, for a kind that names one, such as an R2 bucket or a D1 database. */
  resource?: string;
  /** The resource's id, for a kind that carries one, such as a D1 database. */
  id?: string;
  /** The value of a `text` binding, which the config holds in plain text. */
  value?: string;
}

/** What cairn reads from a site's Cloudflare config. */
export interface CloudflareConfig {
  /** The Worker's name. */
  workerName: string;
  /** The Worker's compatibility date, as `YYYY-MM-DD`. */
  compatibilityDate: string;
  /** Every binding the Worker declares, in the order the config lists them. */
  bindings: CloudflareBinding[];
  /** Whether the config sets `observability.enabled` to `true`, so Workers Logs keeps the Worker's logs. */
  observability: boolean;
}

/** The config file a cf project keeps at its root. */
const CLOUDFLARE_CONFIG_FILE = 'cloudflare.config.ts';

/** The parts of the loader's parsed config the reader reads. */
interface ParsedConfig {
  worker?: {
    name?: unknown;
    compatibilityDate?: unknown;
    observability?: { enabled?: unknown };
    env?: Record<string, { type?: unknown; name?: unknown; id?: unknown; value?: unknown }>;
  };
}

type Loader = (path: string, ctx: { isPreview: boolean; mode: string | undefined }) => Promise<{ config: ParsedConfig }>;

/**
 * Read the Cloudflare config of the site at `root` through Cloudflare's loader, evaluated as a
 *  production build would evaluate it.
 * @throws CairnError `config.cloudflare-config-unreadable` when the site has no
 *  `cloudflare.config.ts`, has no `cf` installed, or holds a config that fails to load or validate.
 */
export async function readCloudflareConfig(root: string): Promise<CloudflareConfig> {
  const { existsSync } = await import('node:fs');
  const { findPackageJSON } = await import('node:module');
  const { dirname, join, resolve } = await import('node:path');
  const { pathToFileURL } = await import('node:url');

  const site = resolve(root);
  const file = join(site, CLOUDFLARE_CONFIG_FILE);
  const unreadable = (message: string, cause?: unknown) =>
    new CairnError('config.cloudflare-config-unreadable', { message, cause });
  const failed = (what: string, err: unknown) =>
    unreadable(`${what}: ${err instanceof Error ? err.message : String(err)}`, err);
  if (!existsSync(file)) throw unreadable(`cairn: ${site} holds no ${CLOUDFLARE_CONFIG_FILE}`);

  // `findPackageJSON` throws for a package it can't resolve, though its type also allows undefined.
  // Any other throw, such as a `package.json` that doesn't parse, names its own cause.
  let pkg: string | undefined;
  try {
    const cf = findPackageJSON('cf', pathToFileURL(join(site, 'package.json')));
    pkg = cf && findPackageJSON('@cloudflare/config', pathToFileURL(cf));
  } catch (err) {
    if ((err as { code?: unknown }).code !== 'ERR_MODULE_NOT_FOUND') {
      throw failed(`cairn: cf can't be resolved from ${site}`, err);
    }
  }
  if (!pkg) throw unreadable(`cairn: ${site} has no cf installed, so ${CLOUDFLARE_CONFIG_FILE} can't be read`);

  let parsed: ParsedConfig;
  try {
    const { loadAndParseConfig } = (await import(pathToFileURL(join(dirname(pkg), 'dist/index.mjs')).href)) as {
      loadAndParseConfig: Loader;
    };
    parsed = (await loadAndParseConfig(file, { isPreview: false, mode: 'production' })).config;
  } catch (err) {
    throw failed(`cairn: ${file} failed to load`, err);
  }

  const worker = parsed.worker;
  if (typeof worker?.name !== 'string' || typeof worker.compatibilityDate !== 'string') {
    throw unreadable(`cairn: ${file} declares no worker with a name and a compatibilityDate`);
  }
  const bindings = Object.entries(worker.env ?? {}).map(([binding, value]): CloudflareBinding => {
    const entry: CloudflareBinding = { binding, kind: String(value.type) };
    if (typeof value.name === 'string') entry.resource = value.name;
    if (typeof value.id === 'string') entry.id = value.id;
    if (typeof value.value === 'string') entry.value = value.value;
    return entry;
  });
  const observability = worker.observability?.enabled === true;
  return { workerName: worker.name, compatibilityDate: worker.compatibilityDate, bindings, observability };
}
