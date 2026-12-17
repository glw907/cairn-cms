// cairn-cms: a made site's first `wrangler.jsonc`. The config is built as an object and serialized,
// never spliced into a template, so an address or a name holding a quote or a backslash still reads
// back as the value it was. The module is pure: it reads no file and runs no command.
import type { SiteRecord } from '../site/record.js';

/**
 * The names and ids the setup tool creates on Cloudflare before it writes the config.
 * @beta
 */
export interface WranglerResources {
  /** The Worker's name. */
  workerName: string;
  /** The auth D1 database: its name and its id. */
  authDatabase: { name: string; id: string };
  /** The R2 bucket that backs the media library. */
  mediaBucket: string;
}

/** The compatibility date a made site's Worker runs under. */
const COMPATIBILITY_DATE = '2026-08-21';

/** Where the installed package keeps the auth migrations the database applies. */
const MIGRATIONS_DIR = 'node_modules/@glw907/cairn-cms/migrations';

/**
 * The text of a made site's first `wrangler.jsonc`, as plain JSON with no comments.
 * @param record - the site's record, whose `deploy.publicOrigin` becomes the Worker's `PUBLIC_ORIGIN`
 * @param resources - the Worker, database, and bucket the setup tool created
 * @returns the file's whole text, ending in a newline
 * @beta
 */
export function wranglerConfig(record: Pick<SiteRecord, 'deploy'>, resources: WranglerResources): string {
  // `deploy` is typed required, but a record read before setup has none.
  const deploy = (record as { deploy?: SiteRecord['deploy'] }).deploy;
  if (deploy === undefined) throw new Error('cairn: wranglerConfig needs a record with a deploy block');
  const config = {
    name: resources.workerName,
    compatibility_date: COMPATIBILITY_DATE,
    observability: { enabled: true },
    upload_source_maps: true,
    assets: { binding: 'ASSETS', not_found_handling: 'none' },
    send_email: [{ name: 'EMAIL' }],
    d1_databases: [
      {
        binding: 'AUTH_DB',
        database_name: resources.authDatabase.name,
        database_id: resources.authDatabase.id,
        migrations_dir: MIGRATIONS_DIR,
      },
    ],
    r2_buckets: [{ binding: 'MEDIA_BUCKET', bucket_name: resources.mediaBucket }],
    vars: { PUBLIC_ORIGIN: deploy.publicOrigin },
  };
  return `${JSON.stringify(config, null, 2)}\n`;
}
