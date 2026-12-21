// cairn-cms: the site suite's edits to a made site's `cloudflare.config.ts`. A setup binds a
// database beside the template's `AUTH_DB`, and the case reads the result. A folder with no config
// (one from `write-site.mjs --new`, which writes none) starts from the local text below, the shape
// `cloudflareConfig` writes for a site that has not reached Cloudflare.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * The config of a site with no Cloudflare resources yet.
 * WATCH: the text mirrors `cloudflareConfig` in `src/lib/scaffold/cloudflare.ts`; change both together.
 */
const LOCAL_CONFIG = `import { bindings, defineConfig } from 'cf/config';

export default defineConfig({
  worker: {
    name: "cairn-site",
    compatibilityDate: "2026-08-21",
    observability: { enabled: true },
    assets: { notFoundHandling: "none" },
    previewUrls: false,
    env: {
      PUBLIC_ORIGIN: bindings.text("http://localhost:4173"),
      AUTH_DB: bindings.d1({ name: "cairn-site-auth", id: "00000000-0000-4000-8000-000000000000" }),
      MEDIA_BUCKET: bindings.r2({ name: "cairn-site-media" }),
      EMAIL: bindings.sendEmail({}),
      ASSETS: bindings.assets(),
      GITHUB_APP_PRIVATE_KEY_B64: bindings.secret(),
      // Uncomment the next line after you set the ANTHROPIC_API_KEY secret on the Worker.
      // ANTHROPIC_API_KEY: bindings.secret(),
    },
  },
});
`;

/** The line a bound database goes after: the template's own auth database. */
const AUTH_LINE = /^( *)AUTH_DB: bindings\.d1\(\{[^\n]*\}\),\n/m;

/**
 * Add one binding to the site's config after `AUTH_DB`, writing the config first when the folder
 * holds none.
 * @param {string} root - The site's folder.
 * @param {string} binding - The binding's name, such as `NOTES_DB`.
 * @param {string} expression - The binding's value, such as `bindings.text("x")`.
 */
function addBinding(root, binding, expression) {
  const file = join(root, 'cloudflare.config.ts');
  const text = existsSync(file) ? readFileSync(file, 'utf8') : LOCAL_CONFIG;
  const match = AUTH_LINE.exec(text);
  if (match === null) throw new Error('cloudflare.config.ts: no AUTH_DB binding to add a binding after');
  if (new RegExp(`^ *${binding}:`, 'm').test(text)) throw new Error(`cloudflare.config.ts: ${binding} is already bound`);
  writeFileSync(file, text.replace(match[0], `${match[0]}${match[1]}${binding}: ${expression},\n`));
}

/**
 * Bind a D1 database in the site's config.
 * @param {string} root - The site's folder.
 * @param {string} binding - The binding's name, such as `NOTES_DB`.
 * @param {{ name: string, id: string }} database - The database's name and its v4 UUID id.
 */
export function bindDatabase(root, binding, { name, id }) {
  addBinding(root, binding, `bindings.d1({ name: ${JSON.stringify(name)}, id: ${JSON.stringify(id)} })`);
}

/**
 * Bind a plain-text value in the site's config, which ships in the committed file.
 * @param {string} root - The site's folder.
 * @param {string} binding - The binding's name.
 * @param {string} value - The text.
 */
export function bindText(root, binding, value) {
  addBinding(root, binding, `bindings.text(${JSON.stringify(value)})`);
}

/**
 * Write a bare config for an app that has never had cairn: the Worker, its assets, and nothing else.
 * @param {string} root - The app's folder.
 * @param {string} name - The Worker's name.
 */
export function writeBareConfig(root, name) {
  writeFileSync(
    join(root, 'cloudflare.config.ts'),
    `import { bindings, defineConfig } from 'cf/config';

export default defineConfig({
  worker: {
    name: ${JSON.stringify(name)},
    compatibilityDate: "2026-08-21",
    env: { ASSETS: bindings.assets() },
  },
});
`,
  );
}
