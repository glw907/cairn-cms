// Setup for `S01-custom-screen`: give the emitted site the developer database the screen reads.
// It adds an `items` table in its own `migrations-app/` directory, the one piece of the example
// site's signups database the template leaves out, and it binds `APP_DB` beside `AUTH_DB` in the
// site's `cloudflare.config.ts`, which the generated `Env` type then names.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { bindDatabase } from '../../made-site-config.mjs';

const MIGRATION = `-- The site's own table, outside cairn's auth store. Its own migrations directory, since
-- \`cf d1 migrations apply\` walks one directory per database.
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

  bindDatabase(root, 'APP_DB', { name: 'cairn-site-app', id: '00000000-0000-4000-8000-000000000001' });
}
