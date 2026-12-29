// cairn-cms: setup's owner statements against the engine's own schema and sign-in. Setup sends them through
// `cf`, which passes each value as text, and this file binds them the same way.
import { env } from 'cloudflare:test';
import { beforeEach, expect, it } from 'vitest';
import { hashToken } from '../../lib/auth/crypto.js';
import { consumeToken, findEditor } from '../../lib/auth/store.js';
import { ownerStatements, signInQuery } from '../../lib/cli/setup/cloudflare/seed.js';
import { countRows } from './_auth-harness.js';

const db = env.AUTH_DB;
const NOW = 1_800_000_000_000;
const TEN_MINUTES = 10 * 60_000;

/** Runs the statements as one setup run would, and returns the token its link carries. */
async function seed(now = NOW): Promise<string> {
  const { statements, token } = await ownerStatements({ email: 'Owner@Example.com', now });
  for (const { sql, params } of statements) await db.prepare(sql).bind(...params).run();
  return token;
}

// The harness database keeps its rows across a file.
beforeEach(async () => {
  await db.batch([db.prepare('DELETE FROM magic_token'), db.prepare('DELETE FROM editor')]);
});

it("the statements run on the engine's migrated database", async () => {
  const token = await seed();
  expect(await findEditor(db, 'owner@example.com')).toEqual({ email: 'owner@example.com', displayName: 'owner', role: 'owner' });
  expect((await db.prepare('SELECT * FROM editor').all()).results).toMatchObject([{ created_at: NOW }]);
  const rows = await db.prepare('SELECT * FROM magic_token').all();
  expect(rows.results).toEqual([
    { token_hash: await hashToken(token), email: 'owner@example.com', expires_at: NOW + TEN_MINUTES, created_at: NOW, nonce_hash: null },
  ]);
  // A second run keeps the owner and adds a sign-in.
  await seed(NOW + 1);
  expect((await db.prepare('SELECT * FROM editor').all()).results).toMatchObject([{ created_at: NOW }]);
  expect(await countRows('magic_token')).toBe(2);
});

it('the auth store confirms the token once, within 10 minutes', async () => {
  const token = await hashToken(await seed());
  expect(await consumeToken(db, token, NOW + TEN_MINUTES)).toBeNull();
  expect(await consumeToken(db, token, NOW + TEN_MINUTES - 1)).toBe('owner@example.com');
  expect(await consumeToken(db, token, NOW + TEN_MINUTES - 1)).toBeNull();
});

it('the sign-in query finds a saved sign-in until its link is used', async () => {
  const token = await hashToken(await seed());
  const find = async (expiresAt: number) => {
    const { sql, params } = signInQuery({ email: 'Owner@Example.com', expiresAt });
    return (await db.prepare(sql).bind(...params).all()).results;
  };
  expect(await find(NOW + TEN_MINUTES)).toHaveLength(1);
  expect(await find(NOW + TEN_MINUTES + 1)).toEqual([]);
  await consumeToken(db, token, NOW + 1);
  expect(await find(NOW + TEN_MINUTES)).toEqual([]);
});
