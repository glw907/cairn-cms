// cairn-cms: the shared parts of an admin form that answers a refusal in place. Internal to the
// admin screens; a plain module, so the pending flag stays a `$state` the screen owns.
import type { ActionResult, SubmitFunction } from '$app/forms';
import { resetOnPageShow, whenRestored } from './page-restore.js';

/** What an admin form says when the request itself failed: a thrown fetch, an action that threw, or a non-JSON answer. */
export const FAILURE_NOTICE = 'That did not go through. Your text is still here; please try again.';

/** The result types a form hands to {@link RefusalOptions.onResult}: every one except a redirect. */
export type SettledResult = Exclude<ActionResult, { type: 'redirect' }>;

/** What {@link refusalSubmit} needs from the screen that owns the form. */
export interface RefusalOptions {
  /** Reads the screen's pending flag, a `$state` boolean. */
  isPending: () => boolean;
  /** Writes the screen's pending flag. */
  setPending: (pending: boolean) => void;
  /**
   * Runs for every result that is not a redirect, once `update()` has applied it and the flag has
   * cleared, so a screen keyed on its own state never remounts an alert for the previous `form`. An
   * `error` result arrives here and nowhere else, since it is never applied to the page, and so does
   * an `update()` that rejects, as an `error` result carrying the rejection's message.
   */
  onResult?: (result: SettledResult, formElement: HTMLFormElement) => void;
  /** Refresh every load after a refusal, for a screen whose data decides who can act. */
  refreshAllOnFailure?: boolean;
}

/**
 * Build the `use:enhance` submit function for one form on a screen. A repeat submit while the
 * flag is raised is cancelled, since Kit's `enhance` has no guard of its own. A redirect leaves the
 * screen with a document load, so an expired session still lands on sign-in and the page rereads
 * everything; the flag stays raised for it, and a back-forward-cache restore of the screen clears
 * it. A `success` or `failure` goes through Kit's `update()`, which keeps the screen mounted, and
 * the flag stays raised until that settles. An `error` is not applied: `applyAction` would replace
 * the screen with the error page and take the working copy with it, so it reaches `onResult` and
 * the screen shows {@link FAILURE_NOTICE} instead.
 */
export function refusalSubmit(options: RefusalOptions): SubmitFunction {
  return ({ cancel }) => {
    if (options.isPending()) {
      cancel();
      return;
    }
    options.setPending(true);
    return async ({ result, update, formElement }) => {
      if (result.type === 'redirect') {
        const stop = resetOnPageShow(() => {
          stop();
          options.setPending(false);
        }, whenRestored);
        window.location.assign(result.location);
        return;
      }
      let settled: SettledResult = result;
      if (result.type !== 'error') {
        try {
          await update(options.refreshAllOnFailure && result.type === 'failure' ? { refreshAll: true } : undefined);
        } catch (error) {
          settled = { type: 'error', error: { status: 500, message: error instanceof Error ? error.message : String(error) } };
        }
      }
      options.setPending(false);
      options.onResult?.(settled, formElement);
    };
  };
}

/**
 * A mount-time action: focus the element, for a refusal that has just appeared. The admin sheet
 * gives every `[tabindex]` element a `scroll-margin-top`, so the scroll the focus brings clears the
 * sticky topbar.
 */
export function focusOnMount(node: HTMLElement): void {
  node.focus();
}

/** The words of a delete refusal, which the list and the edit screen both show. */
export interface DeleteRefusalText {
  /** The first line, which names the entry's kind in lower case: "This post ...". */
  title: string;
  /** The count of blocking entries and the way out, under the title. */
  detail: string;
  /** The title and the detail as one line for the live region, so a screen reader hears the banner's words. */
  announcement: string;
}

/**
 * Lower-case a concept's singular name for a sentence, keeping a word written in capitals, so
 * "Post" reads "post" and "FAQ" stays "FAQ".
 */
export function nounInSentence(noun: string): string {
  return noun
    .split(' ')
    .map((word) => (word.length > 1 && word === word.toUpperCase() && /[A-Z]/.test(word) ? word : word.toLowerCase()))
    .join(' ');
}

/**
 * The sentence the Delete dialog shows when other entries block the delete. `noun` is the deleted
 * entry's singular name in any case. `count` is how many entries link to it, or include it when
 * `kind` is `'include'`; the linkers can belong to any concept, so they are always "entries".
 */
export function blockedDeleteSentence(noun: string, count: number, kind: 'link' | 'include'): string {
  const single = count === 1;
  const entries = `${count} ${single ? 'entry' : 'entries'}`;
  if (kind === 'include') {
    return `This ${nounInSentence(noun)} is included by ${entries}. Remove the include first, then delete again.`;
  }
  return `${entries} ${single ? 'links' : 'link'} here. Remove or repoint ${single ? 'it' : 'them'} before deleting, so no link is left broken.`;
}

/**
 * Build a delete refusal's words. `noun` is the concept's singular name in any case. `count` is
 * the number of entries that block the delete: entries that link to it, or entries that include
 * it when `kind` is `'include'`.
 */
export function deleteRefusalText(noun: string, count: number, kind: 'link' | 'include'): DeleteRefusalText {
  const title = `This ${nounInSentence(noun)} could not be deleted.`;
  let detail: string;
  if (kind === 'include') {
    detail = `${count} ${count === 1 ? 'entry includes' : 'entries include'} it. Remove the include first, then delete again.`;
  } else if (count === 1) {
    detail = '1 entry now links to it. Remove or repoint the link listed below, then delete again.';
  } else {
    detail = `${count} entries now link to it. Remove or repoint the links listed below, then delete again.`;
  }
  return { title, detail, announcement: `${title} ${detail}` };
}
