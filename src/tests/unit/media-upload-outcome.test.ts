import { describe, it, expect } from 'vitest';
import {
  readUploadResponse,
  type UploadOutcome,
} from '../../lib/admin/media-upload-outcome.js';
import type { MediaEntry } from '../../lib/media/manifest.js';
// `UploadResult` retired from the public barrel (4b, Task 1); still exported at its declaring
// module, which this test imports directly.
import type { UploadResult } from '../../lib/sveltekit/content-routes-media-ingest.js';
import { formatMediaToken } from '../../lib/content/media-reference.js';

function record(overrides: Partial<MediaEntry> = {}): MediaEntry {
  return {
    hash: '0123456789abcdef',
    sha256: 'f'.repeat(64),
    slug: 'blue-shoes',
    displayName: 'Blue shoes',
    originalFilename: 'blue-shoes.png',
    alt: 'Blue running shoes',
    ext: 'webp',
    contentType: 'image/webp',
    bytes: 1234,
    width: 800,
    height: 600,
    createdAt: '2026-06-16T00:00:00.000Z',
    ...overrides,
  };
}

function result(overrides: Partial<UploadResult> = {}): UploadResult {
  return {
    reference: 'media:blue-shoes.0123456789abcdef',
    record: record(),
    reused: false,
    mismatch: false,
    ...overrides,
  };
}

/** Read an action-result envelope the way an upload surface does: a 200 response whose body the
 *  stand-in deserialize parses, so each envelope reaches the module-internal mapper. */
async function outcomeOf(envelope: unknown): Promise<UploadOutcome> {
  return readUploadResponse(new Response(JSON.stringify(envelope), { status: 200 }), (text) => JSON.parse(text));
}

describe('readUploadResponse from a success envelope', () => {
  it('yields an inserted outcome carrying the reference and the record', async () => {
    const out: UploadOutcome = await outcomeOf({
      type: 'success',
      status: 200,
      data: result(),
    });
    expect(out.kind).toBe('inserted');
    if (out.kind !== 'inserted') throw new Error('expected inserted');
    expect(out.reference).toBe('media:blue-shoes.0123456789abcdef');
    expect(out.record.hash).toBe('0123456789abcdef');
    expect(out.reused).toBe(false);
  });

  it('re-derives the reference from the record slug and hash, not the loose server string', async () => {
    // Defense in depth: the server sends a `reference` field, but the outcome must rebuild the token
    // from the validated record fields so the insert depends only on grammar-constrained values. A
    // server reference that diverges from the record is ignored in favor of the derived token.
    const out = await outcomeOf({
      type: 'success',
      status: 200,
      data: result({
        reference: 'media:tampered.deadbeefdeadbeef',
        record: record({ slug: 'blue-shoes', hash: '0123456789abcdef' }),
      }),
    });
    expect(out.kind).toBe('inserted');
    if (out.kind !== 'inserted') throw new Error('expected inserted');
    expect(out.reference).toBe(formatMediaToken({ slug: 'blue-shoes', hash: '0123456789abcdef' }));
    expect(out.reference).toBe('media:blue-shoes.0123456789abcdef');
  });

  it('flags a dedup reuse with reused true', async () => {
    const out = await outcomeOf({
      type: 'success',
      status: 200,
      data: result({ reused: true }),
    });
    expect(out.kind).toBe('inserted');
    if (out.kind !== 'inserted') throw new Error('expected inserted');
    expect(out.reused).toBe(true);
  });
});

describe('readUploadResponse from a failure envelope', () => {
  it('maps the too_large wire reason to the too-large failure kind', async () => {
    const out = await outcomeOf({ type: 'failure', status: 413, data: { error: 'too_large' } });
    expect(out.kind).toBe('failed');
    if (out.kind !== 'failed') throw new Error('expected failed');
    expect(out.failure).toBe('too-large');
  });

  it('maps the unsupported_type wire reason to the decode-unsupported failure kind', async () => {
    const out = await outcomeOf({
      type: 'failure',
      status: 415,
      data: { error: 'unsupported_type' },
    });
    expect(out.kind).toBe('failed');
    if (out.kind !== 'failed') throw new Error('expected failed');
    expect(out.failure).toBe('decode-unsupported');
  });

  it('maps the session_expired wire reason to a session-expired outcome', async () => {
    const out = await outcomeOf({
      type: 'failure',
      status: 401,
      data: { error: 'session_expired' },
    });
    expect(out.kind).toBe('session-expired');
  });

  it('maps an unrecognized refuse reason to a generic failure', async () => {
    const out = await outcomeOf({
      type: 'failure',
      status: 503,
      data: { error: 'binding_missing' },
    });
    expect(out.kind).toBe('failed');
    if (out.kind !== 'failed') throw new Error('expected failed');
    expect(out.failure).toBe('generic');
  });

  it('treats a missing error field as a generic failure', async () => {
    const out = await outcomeOf({ type: 'failure', status: 500, data: undefined });
    expect(out.kind).toBe('failed');
    if (out.kind !== 'failed') throw new Error('expected failed');
    expect(out.failure).toBe('generic');
  });
});

describe('readUploadResponse from a redirect (expired session)', () => {
  it('treats an opaqueredirect response as session-expired', async () => {
    expect((await outcomeOf({ type: 'opaqueredirect', status: 0 })).kind).toBe('session-expired');
  });

  it('treats a status-0 response as session-expired', async () => {
    expect((await outcomeOf({ type: 'error', status: 0 })).kind).toBe('session-expired');
  });
});

describe('readUploadResponse from an unexpected envelope', () => {
  it('treats a redirect-typed action result as session-expired', async () => {
    expect((await outcomeOf({ type: 'redirect', status: 303 })).kind).toBe('session-expired');
  });

  it('treats an error-typed action result with a non-zero status as a generic failure', async () => {
    const out = await outcomeOf({ type: 'error', status: 500 });
    expect(out.kind).toBe('failed');
    if (out.kind !== 'failed') throw new Error('expected failed');
    expect(out.failure).toBe('generic');
  });
});

describe('readUploadResponse', () => {
  // A plain JSON stand-in for SvelteKit's deserialize: the reader only needs a parse that throws
  // on a body that is not a serialized action result.
  const parse = (text: string): unknown => JSON.parse(text);

  it('reads an opaque manual-redirect response as session-expired without reading a body', async () => {
    let read = false;
    const opaque = {
      type: 'opaqueredirect',
      status: 0,
      text: async () => {
        read = true;
        return '';
      },
    } as unknown as Response;
    expect(await readUploadResponse(opaque, parse)).toEqual({ kind: 'session-expired' });
    expect(read).toBe(false);
  });

  it('reads a status-0 response as session-expired', async () => {
    expect(await readUploadResponse(Response.error(), parse)).toEqual({ kind: 'session-expired' });
  });

  it('reads an HTML error page as a generic failure', async () => {
    const page = new Response('<!doctype html><title>502</title>', { status: 502 });
    expect(await readUploadResponse(page, parse)).toEqual({ kind: 'failed', failure: 'generic' });
  });

  it('maps a parsed success result to an inserted outcome', async () => {
    const body = JSON.stringify({ type: 'success', status: 200, data: result() });
    const outcome = await readUploadResponse(new Response(body, { status: 200 }), parse);
    expect(outcome).toEqual({ kind: 'inserted', reference: 'media:blue-shoes.0123456789abcdef', record: record(), reused: false });
  });

  it('maps a refused action result to its failure kind', async () => {
    const body = JSON.stringify({ type: 'failure', status: 413, data: { error: 'too_large' } });
    expect(await readUploadResponse(new Response(body, { status: 200 }), parse)).toEqual({
      kind: 'failed',
      failure: 'too-large',
    });
  });
});
