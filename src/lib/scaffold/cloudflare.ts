// cairn-cms: a made site's first `cloudflare.config.ts`. Each value is serialized with
// `JSON.stringify` before it enters the text, so a name or an address holding a quote or a backslash
// reads back as the value it was. The module is pure: it reads no file and runs no command.
import type { SiteRecord } from '../site/record.js';

/**
 * The names and ids the setup tool creates on Cloudflare before it writes the config.
 * @beta
 */
export interface CloudflareResources {
  /** The Worker's name. */
  workerName: string;
  /** The auth D1 database: its name and its id. */
  authDatabase: { name: string; id: string };
  /** The R2 bucket that backs the media library. */
  mediaBucket: string;
  /**
   * The Cloudflare account that holds the Worker. When set, the config names it, so `cf` picks that
   * account under a token that can reach more than one.
   */
  accountId?: string;
}

/** The compatibility date a made site's Worker runs under. */
const COMPATIBILITY_DATE = '2026-08-21';

const str = (value: string): string => JSON.stringify(value);

/**
 * The text of a made site's first `cloudflare.config.ts`.
 *
 * The config declares `GITHUB_APP_PRIVATE_KEY_B64` as a required secret and writes
 * `ANTHROPIC_API_KEY` as a comment: `cf deploy` refuses a Worker whose declared secret is unset, and
 * the Anthropic key is optional.
 * @param record - the site's record, whose `deploy.publicOrigin` becomes the Worker's `PUBLIC_ORIGIN`
 * @param resources - the Worker, database, bucket, and optional account the setup tool created
 * @returns the file's whole text, ending in a newline
 * @beta
 */
export function cloudflareConfig(record: Pick<SiteRecord, 'deploy'>, resources: CloudflareResources): string {
  // `deploy` is typed required, but a record read before setup has none.
  const deploy = (record as { deploy?: SiteRecord['deploy'] }).deploy;
  if (deploy === undefined) throw new Error('cairn: cloudflareConfig needs a record with a deploy block');
  const { workerName, authDatabase, mediaBucket, accountId } = resources;
  const lines = [
    "import { bindings, defineConfig } from 'cf/config';",
    '',
    'export default defineConfig({',
    ...(accountId === undefined ? [] : [`  accountId: ${str(accountId)},`]),
    '  worker: {',
    `    name: ${str(workerName)},`,
    `    compatibilityDate: ${str(COMPATIBILITY_DATE)},`,
    '    observability: { enabled: true },',
    '    assets: { notFoundHandling: "none" },',
    '    env: {',
    `      PUBLIC_ORIGIN: bindings.text(${str(deploy.publicOrigin)}),`,
    `      AUTH_DB: bindings.d1({ name: ${str(authDatabase.name)}, id: ${str(authDatabase.id)} }),`,
    `      MEDIA_BUCKET: bindings.r2({ name: ${str(mediaBucket)} }),`,
    '      EMAIL: bindings.sendEmail({}),',
    '      ASSETS: bindings.assets(),',
    '      GITHUB_APP_PRIVATE_KEY_B64: bindings.secret(),',
    '      // Uncomment the next line after you set the ANTHROPIC_API_KEY secret on the Worker.',
    '      // ANTHROPIC_API_KEY: bindings.secret(),',
    '    },',
    '  },',
    '});',
  ];
  return `${lines.join('\n')}\n`;
}
