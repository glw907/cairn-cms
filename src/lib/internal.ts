// cairn-cms: the engine's own entry (@glw907/cairn-cms/internal). The `cairnManifest` plugin's
// generated module and the dev package (its media seed and its dev handle) import these by package
// name, so they need a package export. The repository's scripts import the built files. A site never
// imports from here: the entry carries no semver promise and any name may change in any release. It
// has no tier and no surface snapshot.
export { buildSiteManifest } from './delivery/manifest.js';
export { formatManifest, verifyEntries, verifyManifest, verifyReferences } from './content/manifest.js';
export { parseMediaManifest } from './media/manifest.js';
export { R2_EXT_RE, r2Key } from './media/naming.js';
export {
  CAIRN_DEV_BACKEND_FLAG,
  CAIRN_DEV_BACKEND_MESSAGE,
  CAIRN_DEV_BACKEND_NON_LOCAL_MESSAGE,
  isDevBackendFlagSet,
  isLocalHost,
} from './dev-flag.js';
export { devBackendContent, devBackendOptIn } from './sveltekit/dev-gate.js';
export { HASH_RE } from './content/media-reference.js';
export {
  CLOUDFLARE_CONFIG_FILE,
  readCloudflareConfig,
  type CloudflareBinding,
  type CloudflareConfig,
} from './vite/cloudflare-config.js';
