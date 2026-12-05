import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';
import { renderConditionResponse } from '../../lib/sveltekit/condition-response.js';

/** The fixture folder that pins each refusal's HTML byte for byte. */
const FIXTURES = join(__dirname, 'fixtures/refusal-pages');

function fixture(name: string): string {
  return readFileSync(join(FIXTURES, `${name}.html`), 'utf8');
}

// One row per served page, with inputs that reach every interpolated slot, so an escaping change
// shows as a byte difference.
const REFUSALS = [
  {
    name: 'https-required',
    id: 'edge.https-not-forced',
    ctx: { url: new URL('http://test.dev/admin/login?next=%22%3E%3Cscript%3E') },
    status: 400,
  },
  { name: 'csrf-required', id: 'auth.csrf-token-invalid', ctx: {}, status: 403 },
  { name: 'identity-unresolved-default', id: 'auth.identity-unresolved', ctx: {}, status: 403 },
  {
    name: 'identity-unresolved-label',
    id: 'auth.identity-unresolved',
    ctx: { label: 'Acme <SSO> & "co"' },
    status: 403,
  },
  { name: 'identity-unknown-default', id: 'auth.identity-unknown', ctx: { email: 'ed@x.dev' }, status: 403 },
  {
    name: 'identity-unknown-label',
    id: 'auth.identity-unknown',
    ctx: { email: 'ed<b>@x.dev', label: 'Acme <SSO> & "co"' },
    status: 403,
  },
] as const;

describe('refusal pages', () => {
  it.each(REFUSALS)('serves each refusal with the HTML it had: $name', async ({ name, id, ctx, status }) => {
    const res = renderConditionResponse(id, ctx);
    expect(res.status).toBe(status);
    expect(res.headers.get('content-type')).toMatch(/text\/html/);
    expect(await res.text()).toBe(fixture(name));
  });
});
