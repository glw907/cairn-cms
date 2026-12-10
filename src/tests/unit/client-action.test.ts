// The admin's one request module: every scripted post and the upload carry the CSRF header, read
// from the getter at send time, beside whatever else the caller sent.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { stringify as devalueStringify } from 'devalue';

// The real $app/forms exists only inside a kit app. The component project's stand-in runs the same
// two parse steps the real deserialize runs on an action envelope.
vi.mock('$app/forms', () => import('../component/_app-forms.js'));

const { postAdminAction, sendAdminRequest } = await import('../../lib/admin/client-action.js');
const { buildUploadRequest, sendUpload } = await import('../../lib/admin/client-ingest.js');

/** An action-result envelope, as SvelteKit serializes one. */
function envelope(type: 'success' | 'failure', data: unknown): Response {
  return new Response(JSON.stringify({ type, status: type === 'success' ? 200 : 400, data: devalueStringify(data) }));
}

let fetchMock: ReturnType<typeof vi.fn>;

/** The headers of the `n`th request the stubbed fetch was handed, as a plain record. */
function sentHeaders(n = 0): Record<string, string> {
  return (fetchMock.mock.calls[n][1] as RequestInit).headers as Record<string, string>;
}

beforeEach(() => {
  fetchMock = vi.fn(async () => envelope('success', { done: true }));
  vi.stubGlobal('fetch', fetchMock);
  // The node environment has no page, so each test stands one in for the URL check to resolve against.
  vi.stubGlobal('location', new URL('https://site.test/admin/posts/a'));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('postAdminAction', () => {
  it('adds the CSRF header to every admin post', async () => {
    await postAdminAction(() => 'tok-1', '?/scan', { method: 'POST', body: new FormData() });
    await postAdminAction(undefined, '?/scan', { method: 'POST', body: new FormData() });
    expect(sentHeaders(0)['X-Cairn-CSRF']).toBe('tok-1');
    // No getter outside an admin layout: the header still goes, empty, and the guard refuses it.
    expect(sentHeaders(1)['X-Cairn-CSRF']).toBe('');
  });

  it('reads the token again on each call, so a rotated token is sent', async () => {
    let token = 'first';
    const csrf = () => token;
    await postAdminAction(csrf, '?/scan', { method: 'POST' });
    token = 'rotated';
    await postAdminAction(csrf, '?/scan', { method: 'POST' });
    expect(sentHeaders(0)['X-Cairn-CSRF']).toBe('first');
    expect(sentHeaders(1)['X-Cairn-CSRF']).toBe('rotated');
  });

  it('passes on the method, body, content type, and redirect mode it was given', async () => {
    const signal = new AbortController().signal;
    await postAdminAction(() => 'tok', '/admin/posts/a?/tidy', {
      method: 'POST',
      redirect: 'manual',
      headers: { 'Content-Type': 'text/plain' },
      body: '{"text":"x"}',
      signal,
    });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/admin/posts/a?/tidy');
    expect(init.method).toBe('POST');
    expect(init.redirect).toBe('manual');
    expect(init.body).toBe('{"text":"x"}');
    expect(init.signal).toBe(signal);
    expect(sentHeaders()).toEqual({ 'Content-Type': 'text/plain', 'X-Cairn-CSRF': 'tok' });
  });

  it('keeps the other headers a caller passes', async () => {
    await postAdminAction(() => 'tok', '?/x', { method: 'POST', headers: { 'X-Cairn-Filename': 'a.png', Accept: 'application/json' } });
    expect(sentHeaders()).toEqual({ 'X-Cairn-Filename': 'a.png', Accept: 'application/json', 'X-Cairn-CSRF': 'tok' });
  });

  it('replaces a CSRF header the caller passes, whatever its letter case', async () => {
    await postAdminAction(() => 'tok', '?/x', { method: 'POST', headers: { 'x-cairn-csrf': 'forged', Accept: 'text/plain' } });
    expect(sentHeaders()).toEqual({ Accept: 'text/plain', 'X-Cairn-CSRF': 'tok' });
  });

  it('answers a network failure as a miss', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    expect(await postAdminAction(() => 'tok', '?/x', { method: 'POST' })).toEqual({ ok: false });
  });

  it('answers the expired-session redirect as sessionExpired', async () => {
    fetchMock.mockResolvedValueOnce({ type: 'opaqueredirect', status: 0, text: async () => '' } as unknown as Response);
    expect(await postAdminAction(() => 'tok', '?/x', { method: 'POST', redirect: 'manual' })).toEqual({
      ok: false,
      sessionExpired: true,
    });
  });

  it('answers a refused origin as a miss', async () => {
    expect(await postAdminAction(() => 'tok', 'https://elsewhere.test/admin?/x', { method: 'POST' })).toEqual({ ok: false });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('reads a success envelope as its data and a failure as a miss with the server data', async () => {
    expect(await postAdminAction(() => 'tok', '?/x', { method: 'POST' })).toEqual({ ok: true, data: { done: true } });
    fetchMock.mockResolvedValueOnce(envelope('failure', { error: 'csrf' }));
    expect(await postAdminAction(() => 'tok', '?/x', { method: 'POST' })).toEqual({ ok: false, data: { error: 'csrf' } });
  });
});

describe('sendAdminRequest', () => {
  it('sends an upload through the same request', async () => {
    const { url, init } = buildUploadRequest({
      conceptId: 'posts',
      id: 'my-entry',
      bytes: new Uint8Array([1, 2, 3]),
      contentType: 'image/webp',
      filename: 'trip.webp',
    });
    const res = await sendUpload(url, init, () => 'tok-up');
    expect(res).toBeInstanceOf(Response);
    const [sentUrl, sent] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(sentUrl).toBe('/admin/posts/my-entry?/upload');
    expect(sent.method).toBe('POST');
    expect(sent.redirect).toBe('manual');
    expect(sentHeaders()).toMatchObject({ 'Content-Type': 'text/plain', 'X-Cairn-CSRF': 'tok-up' });
  });

  it('returns the raw response and lets a network failure reject', async () => {
    const res = await sendAdminRequest(() => 'tok', '?/x', { method: 'POST' });
    expect(res.status).toBe(200);
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await expect(sendAdminRequest(() => 'tok', '?/x', { method: 'POST' })).rejects.toThrow('Failed to fetch');
  });

  it('refuses a URL on another origin and sends nothing', async () => {
    for (const url of [
      'https://elsewhere.test/admin?/x',
      '//elsewhere.test/admin?/x',
      'http://site.test/admin?/x',
      'https://site.test:8443/admin?/x',
      '/\\elsewhere.test/admin?/x',
      'http://[',
    ]) {
      await expect(sendAdminRequest(() => 'tok', url, { method: 'POST' })).rejects.toThrow(/origin/);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sends a relative URL and a same-origin absolute URL', async () => {
    for (const url of ['?/x', '/admin/posts/a?/tidy', 'https://site.test/admin/posts/a?/tidy']) {
      await sendAdminRequest(() => 'tok', url, { method: 'POST' });
    }
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      '?/x',
      '/admin/posts/a?/tidy',
      'https://site.test/admin/posts/a?/tidy',
    ]);
    expect(sentHeaders(2)['X-Cairn-CSRF']).toBe('tok');
  });

  it('refuses a relative URL that a base element points at another origin', async () => {
    vi.stubGlobal('document', { baseURI: 'https://elsewhere.test/' });
    await expect(sendAdminRequest(() => 'tok', '?/x', { method: 'POST' })).rejects.toThrow(/origin/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('with no page to resolve against, sends a relative URL and refuses an absolute one', async () => {
    vi.stubGlobal('location', undefined);
    await sendAdminRequest(() => 'tok', '/admin/posts/a?/tidy', { method: 'POST' });
    await expect(sendAdminRequest(() => 'tok', 'https://elsewhere.test/admin?/x', { method: 'POST' })).rejects.toThrow(/origin/);
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(['/admin/posts/a?/tidy']);
  });
});
