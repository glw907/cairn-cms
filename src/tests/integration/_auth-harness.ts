import { env } from 'cloudflare:test';
import { vi } from 'vitest';
import type { CookieJar, CookieSetOptions } from '../../lib/sveltekit/types.js';
import type { Editor } from '../../lib/auth/types.js';

export { expectRedirect, expectHttpError } from '../_redirect-assertions.js';

/**
 * Insert an editor row directly. The editor table is the allowlist, so a row is "may sign in".
 * `role` is open (`string`): migration 0001 dropped the column's CHECK constraint, so a fixture
 * can seed any vocabulary-shaped role name a test needs.
 */
export async function seedEditor(email: string, displayName: string, role: string, now = Date.now()): Promise<void> {
  await env.AUTH_DB.prepare(
    'INSERT INTO editor (email, display_name, role, created_at) VALUES (?, ?, ?, ?)',
  )
    .bind(email, displayName, role, now)
    .run();
}

/** Count the rows in a table, for assertions that nothing was written or consumed. */
export async function countRows(table: 'editor' | 'magic_token' | 'session'): Promise<number> {
  const row = await env.AUTH_DB.prepare(`SELECT COUNT(*) AS n FROM ${table}`).first<{ n: number }>();
  return row?.n ?? 0;
}

/**
 * Silence and spy on every console sink the log chokepoint writes to, so a test can prove nothing
 * was logged. The caller restores the mocks.
 */
export function spyOnLogs() {
  return (['log', 'info', 'warn', 'error'] as const).map((level) =>
    vi.spyOn(console, level).mockImplementation(() => {}),
  );
}

/** An in-memory cookie jar matching the slice of SvelteKit's `cookies` API the engine uses. */
export function makeCookies(initial: Record<string, string> = {}): CookieJar & { jar: Map<string, string> } {
  const jar = new Map(Object.entries(initial));
  return {
    jar,
    get: (name) => jar.get(name),
    set: (name, value) => void jar.set(name, value),
    delete: (name) => void jar.delete(name),
  };
}

/**
 * Like makeCookies, but records every set and delete call, for cookie-attribute asserts. The
 * delete options matter as much as the set ones: SvelteKit's own delete defaults `secure` on,
 * and a browser discards a Secure `Set-Cookie` sent over http, so a delete that disagrees with
 * its setter leaves the cookie alive on a non-localhost http dev host.
 */
export function makeRecordingCookies(
  initial: Record<string, string> = {},
): CookieJar & {
  sets: { name: string; value: string; opts: CookieSetOptions }[];
  deletes: { name: string; opts: { path: string; secure?: boolean } }[];
} {
  const jar = new Map(Object.entries(initial));
  const sets: { name: string; value: string; opts: CookieSetOptions }[] = [];
  const deletes: { name: string; opts: { path: string; secure?: boolean } }[] = [];
  return {
    sets,
    deletes,
    get: (name) => jar.get(name),
    set: (name, value, opts) => {
      jar.set(name, value);
      sets.push({ name, value, opts });
    },
    delete: (name, opts) => {
      jar.delete(name);
      deletes.push({ name, opts });
    },
  };
}

/** Build a request event for a handler. `form` becomes a POST body. */
export function makeEvent(input: {
  url: string;
  form?: Record<string, string>;
  cookies?: CookieJar;
  editor?: Editor | null;
  headers?: Record<string, string>;
}) {
  const { url, form, cookies = makeCookies(), editor = null, headers } = input;
  const request = form
    ? new Request(url, { method: 'POST', body: new URLSearchParams(form), headers })
    : new Request(url, { headers });
  return {
    url: new URL(url),
    request,
    params: {},
    route: { id: '/admin/auth/[...path]' },
    cookies,
    locals: { cairnEditor: editor },
    setHeaders: () => {},
  };
}
