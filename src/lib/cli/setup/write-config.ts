// cairn-cms: the setup step that writes the site's Cloudflare config, once the resources it names exist.
// The config is one file and two scripts in `package.json`, and each names the auth database's id. The
// step takes both texts from `siteFiles`, so a site set up in steps equals one written whole.
import { join } from 'node:path';
import { readIfExists } from '../../guidance/install.js';
import type { CloudflareResources } from '../../scaffold/cloudflare.js';
import { siteFiles } from '../../scaffold/site-files.js';
import { requireInput, type SetupStep } from './step.js';
import { folderNotEmpty, placeFile } from './write-files.js';

const CONFIG_PATH = 'cloudflare.config.ts';
const PACKAGE_PATH = 'package.json';

/** The scripts that apply the auth database's migrations, on this computer and on Cloudflare. */
const MIGRATE_SCRIPTS = ['migrate', 'migrate:remote'];

/** The keys of a `package.json` this step reads. */
interface PackageJson {
  scripts?: Record<string, string>;
}

/** Which of the two places name the auth database already, and the texts they were read from. */
async function readConfig(root: string, { authDatabase }: CloudflareResources) {
  const config = await readIfExists(join(root, CONFIG_PATH));
  const pkg = JSON.parse((await readIfExists(join(root, PACKAGE_PATH))) ?? '{}') as PackageJson;
  return {
    config,
    pkg,
    configNamesId: config?.includes(authDatabase.id) ?? false,
    scriptsNameId: MIGRATE_SCRIPTS.every((name) => pkg.scripts?.[name]?.includes(authDatabase.id)),
  };
}

/** Writes `cloudflare.config.ts`, and the two migrate scripts into the site's `package.json`. */
export const writeConfigStep: SetupStep = {
  id: 'write-config',
  async done({ root, inputs }) {
    if (inputs.resources === undefined) return false;
    const { configNamesId, scriptsNameId } = await readConfig(root, inputs.resources);
    return configNamesId && scriptsNameId;
  },
  async run(context) {
    const { root } = context;
    const resources = requireInput(context, 'resources');
    const texts = new Map(siteFiles(requireInput(context, 'record'), { resources }).map((file) => [file.path, file.text]));
    const { config, pkg, configNamesId, scriptsNameId } = await readConfig(root, resources);
    if (!configNamesId) {
      // Setup writes this file whole, so one without the id is a person's.
      if (config !== null) throw folderNotEmpty(root, [CONFIG_PATH]);
      await placeFile(root, CONFIG_PATH, texts.get(CONFIG_PATH)!);
    }
    if (!scriptsNameId) {
      const { scripts = {} } = JSON.parse(texts.get(PACKAGE_PATH)!) as PackageJson;
      const added = Object.fromEntries(MIGRATE_SCRIPTS.map((name) => [name, scripts[name]]));
      const merged = { ...pkg, scripts: { ...pkg.scripts, ...added } };
      await placeFile(root, PACKAGE_PATH, `${JSON.stringify(merged, null, 2)}\n`);
    }
  },
};
