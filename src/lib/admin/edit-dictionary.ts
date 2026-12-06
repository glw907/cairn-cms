// cairn-cms: the edit screen's personal-dictionary commit, out of EditPage.svelte.

import { postAdminAction } from './client-action.js';

/** How long a save waits on the dictionary commit before it goes out without it. */
export const DICTIONARY_COMMIT_TIMEOUT_MS = 5000;

/** The host-supplied reads `createDictionaryCommit` needs, each read fresh at commit time. */
export interface DictionaryCommitParams {
  /** The address of the entry's `dictionaryAdd` action. */
  getActionUrl: () => string;
  /** The CSRF token, read at send time so a rotated token is the one sent. */
  getCsrf: () => string | undefined;
}

/**
 * Owns the words an author added to the personal dictionary this session and their commit.
 * `pending` is shared with the editor's lint source, which adds each word lowercased as the author
 * picks it. A plain Set, never reactive state: the lint source mutates it and nothing renders
 * from it. A word that fails to commit stays pending for the next save, so none is dropped.
 */
export function createDictionaryCommit(params: DictionaryCommitParams) {
  const pending = new Set<string>();

  /**
   * Commit the pending words through the `dictionaryAdd` action, then drop the words the server
   *  confirms. The edit form's submit awaits this before its request goes out, so the two commits
   *  never race. It resolves on every failure (a network throw, an expired session, a refusal, or
   *  the deadline), leaving the words pending, so a failed commit never blocks the save. The
   *  request is a text/plain POST of a JSON `{ words }` body, the media raw-body transport.
   */
  async function commit(): Promise<void> {
    if (pending.size === 0) return;
    const words = [...pending];
    const outcome = await postAdminAction<{ words?: unknown }>(params.getCsrf, params.getActionUrl(), {
      method: 'POST',
      redirect: 'manual',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({ words }),
      // The save waits on this request, so a stalled commit aborts at the deadline and the save
      // goes out with the words still pending.
      signal: AbortSignal.timeout(DICTIONARY_COMMIT_TIMEOUT_MS),
    });
    if (!outcome.ok) return;
    const merged = outcome.data.words;
    if (!Array.isArray(merged)) return;
    // The action stores words lowercased, so the match is lowercased. A word the server did not
    // confirm stays pending.
    const committed = new Set(merged.filter((w): w is string => typeof w === 'string').map((w) => w.toLowerCase()));
    for (const w of words) if (committed.has(w.toLowerCase())) pending.delete(w);
  }

  return { pending, commit };
}
