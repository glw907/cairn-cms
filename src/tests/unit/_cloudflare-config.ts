// The Cloudflare config loader for the unit tests that read a config through it. The loader is
// found from `cf`'s own folder, as a site's tools find it. A written config goes outside
// `node_modules`, where Node refuses to strip types, beside a link that resolves `cf/config`.
import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { findPackageJSON } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

/** One binding as the loader parses it. */
export interface Binding {
  type: string;
  name?: string;
  id?: string;
  value?: string;
}

/** The parts of a parsed config the tests read. */
export interface LoadedConfig {
  accountId?: string;
  worker: {
    name: string;
    compatibilityDate: string;
    observability: unknown;
    assets: unknown;
    workersDev?: boolean;
    domains?: string[];
    previewUrls?: boolean;
    env: Record<string, Binding>;
  };
}

type Loader = (path: string, options: { isPreview: boolean; mode: undefined }) => Promise<{ config: LoadedConfig }>;

/** A loader bound to a scratch folder, which `dispose` removes. */
export interface ConfigLoader {
  /** Parse the config file at `path`. */
  loadFile(path: string): Promise<LoadedConfig>;
  /** Write `text` as a new config file in the scratch folder and parse it. */
  loadText(text: string): Promise<LoadedConfig>;
  /** Remove the scratch folder. */
  dispose(): void;
}

/**
 * Find the loader from the repository's installed `cf` and make a scratch folder for written configs.
 * @returns the loader, bound to its scratch folder
 */
export async function cloudflareConfigLoader(): Promise<ConfigLoader> {
  const root = process.cwd();
  const cf = findPackageJSON('cf', pathToFileURL(join(root, 'package.json')));
  const pkg = cf && findPackageJSON('@cloudflare/config', pathToFileURL(cf));
  if (!pkg) throw new Error('cf and @cloudflare/config must be installed');
  const { loadAndParseConfig: load } = (await import(pathToFileURL(join(dirname(pkg), 'dist/index.mjs')).href)) as {
    loadAndParseConfig: Loader;
  };
  const dir = mkdtempSync(join(tmpdir(), 'cloudflare-config-'));
  symlinkSync(join(root, 'node_modules'), join(dir, 'node_modules'));
  let seq = 0;
  const loadFile = async (path: string) => (await load(path, { isPreview: false, mode: undefined })).config;
  return {
    loadFile,
    loadText: (text) => {
      const file = join(dir, `cloudflare-${seq++}.config.ts`);
      writeFileSync(file, text);
      return loadFile(file);
    },
    dispose: () => rmSync(dir, { recursive: true, force: true }),
  };
}
