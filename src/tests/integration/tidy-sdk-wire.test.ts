// The default tidy client is private, so this test builds the routes with no `tidy.client` and
// stubs the global `fetch` the installed Anthropic SDK calls. It pins what the SDK puts on the wire
// for one tidy action, so an SDK major that changes a header or a body field fails here.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { createGithubApp } from '../../lib/index.js';
import { createContentRoutesInternal } from '../../lib/sveltekit/content-routes.js';
import { resetKeyHealthForTest } from '../../lib/sveltekit/tidy-key-health.js';
import type { CairnRuntime } from '../../lib/content/types.js';
import type { CairnEvent, CookieJar } from '../../lib/sveltekit/types.js';
import type { Editor } from '../../lib/auth/types.js';
import { withTestEnv } from '../helpers/with-test-env.js';

afterEach(() => {
  resetKeyHealthForTest();
  vi.unstubAllGlobals();
});

const editor: Editor = { email: 'a@b.test', displayName: 'A Tester', role: 'owner', capability: 'owner' };
const CSRF = 'csrf-token-value-0123456789abcdef';

function runtime(): CairnRuntime {
  return {
    siteName: 'Test Site',
    email: { from: 'noreply@test', replyTo: 'noreply@test' },
    concepts: [],
    backend: createGithubApp({ owner: 'o', repo: 'r', branch: 'main', appId: '1', installationId: '2' }),
    manifestPath: 'src/content/.cairn/manifest.json',
    mediaManifestPath: 'src/content/.cairn/media.json',
    media: { enabled: false },
    tidy: { enabled: true, model: 'claude-sonnet-5', conventions: {} },
  } as unknown as CairnRuntime; // only the tidy config and backend the action reads are load-bearing
}

function tidyEvent(): CairnEvent {
  const url = new URL('https://site.example/admin/posts/my-entry');
  const cookies: CookieJar = {
    get: (name) => (name === '__Host-cairn_csrf' ? CSRF : undefined),
    set: () => {},
    delete: () => {},
  };
  return {
    url,
    params: { concept: 'posts', id: 'my-entry' },
    route: { id: '/admin/[concept]/[id]' },
    request: new Request(url, {
      method: 'POST',
      body: JSON.stringify({ text: 'teh cat', scope: 'document' }),
      headers: { 'content-type': 'text/plain', 'x-cairn-csrf': CSRF },
    }),
    locals: { cairnEditor: editor },
    cookies,
    setHeaders: () => {},
  };
}

describe('tidy through the installed Anthropic SDK', () => {
  // The tidy action's first call imports the real SDK cold, which takes about 1.5 s alone and has
  // passed the 5 s default on a loaded CI runner, so the test carries its own ceiling.
  it('sends the 1.x wire shape and parses a canned reply', { timeout: 30_000 }, async () => {
    const seen: { headers: Headers; body: Record<string, unknown> }[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const req = new Request(input, init);
        seen.push({ headers: req.headers, body: JSON.parse(await req.text()) as Record<string, unknown> });
        return new Response(
          JSON.stringify({
            id: 'msg_1',
            type: 'message',
            role: 'assistant',
            model: 'claude-sonnet-5',
            content: [{ type: 'text', text: 'the cat' }],
            stop_reason: 'end_turn',
            stop_sequence: null,
            usage: { input_tokens: 12, output_tokens: 8 },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }),
    );
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const res = (await withTestEnv({ ANTHROPIC_API_KEY: 'sk-test-key' }, () => routes.tidyAction(tidyEvent()))) as {
      corrected?: string;
      tokens?: { input: number; output: number };
    };

    expect(res.corrected).toBe('the cat');
    expect(res.tokens).toEqual({ input: 12, output: 8 });
    expect(seen).toHaveLength(1);
    const { headers, body } = seen[0]!;
    expect(headers.get('anthropic-version')).toBe('2026-10-21');
    expect(headers.get('authorization')).toBe('Bearer sk-test-key');
    for (const key of ['temperature', 'top_p', 'top_k']) expect(body).not.toHaveProperty(key);
    expect(body.model).toBe('claude-sonnet-5');
  });
});
