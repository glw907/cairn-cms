// Setup for `S01-custom-screen`: give the emitted site the developer database the screen reads.
// It adds an `items` table in its own `migrations-app/` directory, the one piece of the example
// site's signups database the template leaves out; the `APP_DB` binding and its `Env` member
// arrive with the template.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const MIGRATION = `-- The site's own table, outside cairn's auth store. Its own migrations directory, since
-- \`wrangler d1 migrations apply\` walks one directory per database.
CREATE TABLE items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
`;

/** @param {string} root */
export default function setup(root) {
  mkdirSync(join(root, 'migrations-app'), { recursive: true });
  writeFileSync(join(root, 'migrations-app/0000_items.sql'), MIGRATION);

  // The emitted template binds APP_DB (with migrations-app) and its generated types name it,
  // since the showcase's wrangler.jsonc carries the entry unmarked; only the folder is missing.
  // WATCH: made-site-delete retires the emitter this fixture reads, and with it this check.
  const wrangler = readFileSync(join(root, 'wrangler.jsonc'), 'utf8');
  if (!wrangler.includes('"binding": "APP_DB"')) throw new Error('wrangler.jsonc: no APP_DB entry');
  const types = readFileSync(join(root, 'worker-configuration.d.ts'), 'utf8');
  if (!types.includes('\tAPP_DB: D1Database;\n')) throw new Error('worker-configuration.d.ts: no APP_DB member');
}
