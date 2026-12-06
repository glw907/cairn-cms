// The edit screen's personal-dictionary commit: pending words go out once, under a deadline, and
// only the words the server confirms leave the pending set.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { stringify as devalueStringify } from 'devalue';

// The real $app/forms exists only inside a kit app. The component project's stand-in runs the same
// two parse steps the real deserialize runs on an action envelope.
vi.mock('$app/forms', () => import('../component/_app-forms.js'));

const { createDictionaryCommit, DICTIONARY_COMMIT_TIMEOUT_MS } = await import('../../lib/admin/edit-dictionary.js');

/** A success envelope carrying the merged dictionary, as the dictionaryAdd action answers. */
function merged(words: unknown): Response {
  return new Response(JSON.stringify({ type: 'success', status: 200, data: devalueStringify({ words }) }));
}

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn(async () => merged(['colour', 'grey']));
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function commitFor() {
  return createDictionaryCommit({
    getActionUrl: () => '/admin/posts/hello?/dictionaryAdd',
    getCsrf: () => 'tok-1',
  });
}

describe('createDictionaryCommit', () => {
  it('posts the pending words once and clears them', async () => {
    const dictionary = commitFor();
    dictionary.pending.add('colour');
    dictionary.pending.add('grey');

    await dictionary.commit();
    await dictionary.commit();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/admin/posts/hello?/dictionaryAdd');
    expect(init.method).toBe('POST');
    expect((init.headers as Record<string, string>)['X-Cairn-CSRF']).toBe('tok-1');
    expect(JSON.parse(init.body as string)).toEqual({ words: ['colour', 'grey'] });
    expect(dictionary.pending.size).toBe(0);
  });

  it('keeps a word the server did not confirm pending', async () => {
    fetchMock.mockResolvedValueOnce(merged(['colour']));
    const dictionary = commitFor();
    dictionary.pending.add('colour');
    dictionary.pending.add('grey');

    await dictionary.commit();

    expect([...dictionary.pending]).toEqual(['grey']);
  });

  it('stops waiting at the commit timeout', async () => {
    // The deadline's signal is held here, so the test fires it without waiting five seconds.
    const deadline = new AbortController();
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(deadline.signal);
    // A stalled server: the request settles only when its signal aborts.
    fetchMock.mockImplementationOnce(
      (_url: string, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => reject(new DOMException('timed out', 'TimeoutError')));
        }),
    );
    const dictionary = commitFor();
    dictionary.pending.add('colour');

    const committing = dictionary.commit();
    deadline.abort();
    await expect(committing).resolves.toBeUndefined();

    expect(timeout).toHaveBeenCalledWith(DICTIONARY_COMMIT_TIMEOUT_MS);
    expect([...dictionary.pending]).toEqual(['colour']);
  });

  it('posts nothing when no word is pending', async () => {
    const dictionary = commitFor();

    await dictionary.commit();

    expect(fetchMock).not.toHaveBeenCalled();
  });
});
