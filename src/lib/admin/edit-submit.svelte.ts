// cairn-cms: the edit screen's save and publish state, its dirty tracking, and its leave guard,
// out of EditPage.svelte.

import { tick, untrack } from 'svelte';
import { beforeNavigate } from '$app/navigation';
import { applyAction, type SubmitFunction } from '$app/forms';
import { afterRender } from '../admin-toolkit/after-render.js';
import { FAILURE_NOTICE } from './refusal.js';
import { resetOnPageShow, whenRestored } from './page-restore.js';
import type { ContentFormFailure, EditData } from '../sveltekit/content-routes.js';

/** The error banner's id: a refused field's `aria-describedby` points at it, and a refusal with no single control focuses it. */
export const ERROR_BANNER_ID = 'cairn-edit-error';

const SESSION_ENDED_NOTICE = 'Your session ended. Please sign in again in a new tab, then save. Your text is still here.';

/** What a refusal can point at: a field's one control, or the button of a field that has only hidden inputs. */
type RefusableControl = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | HTMLButtonElement;

/** The host-supplied reads and actions `createEditSubmit` needs. */
export interface EditSubmitParams {
  /** The edit load's data. */
  getData: () => EditData;
  /** The last content action's failure, or null when none arrived. */
  getForm: () => ContentFormFailure | null | undefined;
  /** The editor's live body. */
  getBody: () => string;
  /** The edit form element, whose controls a refusal or an invalid report points at. */
  getEditForm: () => HTMLFormElement | null;
  /** Whether focus sits in the editing surface, read when a request starts. */
  editorHasFocus: () => boolean;
  /** Focus the editing surface. */
  focusEditor: () => void;
  /** Commit the pending personal-dictionary words, resolving fail-closed under a deadline. */
  commitDictionary: () => Promise<void>;
  /** Announce the current failure again, for a failure that brings no new `form`. */
  reannounce: () => void;
  /** Open the details panel synchronously, so a field inside it can take focus. */
  revealDetails: () => void;
  /** Show the Write pane synchronously, so a field inside it can take focus. */
  revealWrite: () => void;
}

/**
 * Owns the edit form's request state: the Save and Publish working flags, the in-place failure
 * and its notice, the dirty tracking and the one Save guard, the Publish guard, the form actions,
 * the refused-field pointer, and both halves of the leave guard. Call the factory during
 * component init, because `beforeNavigate` and the window listeners register there.
 */
export function createEditSubmit(params: EditSubmitParams) {
  const data = $derived(params.getData());
  const form = $derived(params.getForm());

  // True from the moment the save form submits until the server answers, so the Save button shows a
  // calm "Saving…" state instead of looking inert. A success redirects and reloads the document; every
  // other answer clears it and leaves the author editing.
  let saving = $state(false);
  // The same working state for the Publish button, which rides the edit form via formaction. The
  // submit function reads the submitter to flip the right one, so Save never reads "Saving…" while
  // a publish is in flight.
  let publishing = $state(false);
  // True once a save or publish has failed, or stopped unsent, without leaving the page. The document did not reload, so
  // the page-load facts it carries (the saved flash, the draft and reference warnings, an echoed body
  // a refusal returned) describe an earlier request and no longer describe the editor. Cleared only
  // by the reload a successful save ends in, or by hopping to another entry.
  let failedInPlace = $state(false);
  // The editor's message for a failure the server did not word: a network failure, a non-JSON
  // answer, a refusal that carries no text, or a redirect that sent the request to sign-in. Cleared
  // when the next attempt starts.
  let failureNotice = $state('');
  // The sign-in page an expired session's redirect pointed at, offered as a new-tab link beside the
  // notice so the author can sign in again without leaving the unsaved text. Empty otherwise.
  let signInHref = $state('');
  // The reason the last attempt stopped before it was sent: a required image or reference is empty.
  // It is kept apart from `failureNotice` because the live region reads that one, and the button
  // that takes focus here already reads this reason as its description.
  let requiredReason = $state('');
  // The same reason for the live region, set only when the button already had focus. Focusing it
  // again fires no event, so its description would not be read.
  let spokenReason = $state('');
  // The result that was showing when an attempt stopped. It answers an earlier attempt, so it
  // stays down even after the reason clears. A new result is a new object.
  let supersededForm = $state.raw<ContentFormFailure | null | undefined>(null);
  // The control the last refusal pointed at, while it is still described by the banner.
  let pointed: RefusableControl | null = null;
  // True once a non-edit POST (discard, delete, rename) submits. Those forms navigate the
  // document without flipping busy, so without this the leave guard would fire mid-discard while
  // the page is still dirty, which is the primary discard scenario.
  let leaving = $state(false);
  // Set when the Discard form submits so a double click sends one POST; pageshow clears it.
  let discarding = $state(false);

  /**
   * Resolve a redirect result's location against this page. `href` is the absolute URL the
   * navigation must use, so the value checked is the value followed. `onConcept` says whether it
   * lands on one of this concept's entries, which is how a save or publish that went through
   * answers. Null for a location that does not parse or points off this origin.
   */
  function resolveRedirect(location: string): { href: string; onConcept: boolean } | null {
    try {
      const destination = new URL(location, window.location.href);
      if (destination.origin !== window.location.origin) return null;
      return { href: destination.href, onConcept: destination.pathname.startsWith(`/admin/${data.conceptId}/`) };
    } catch {
      return null;
    }
  }

  // The edit form submits through the enhanced path, so a failed save answers in place and the
  // author keeps the text. The request waits for the pending personal-dictionary commit, which
  // resolves fail-closed (an add that does not land stays pending for the next save) under its
  // deadline, so the wait never blocks the save on a dictionary failure or a stalled request.
  const onEditSubmit: SubmitFunction = async ({ submitter, cancel }) => {
    unpoint();
    failureNotice = '';
    signInHref = '';
    // The browser can't check these fields, because they submit through hidden inputs. Each one
    // marks its button while it is required and empty, with the reason to show. The server still
    // checks every save.
    const empty = params.getEditForm()?.querySelector<HTMLButtonElement>('button[data-cairn-required]');
    if (empty) {
      cancel();
      failedInPlace = true;
      supersededForm = params.getForm();
      requiredReason = empty.dataset.cairnRequired ?? '';
      if (document.activeElement === empty) {
        spokenReason = requiredReason;
        params.reannounce();
      }
      // The banner has to exist before focus lands, or the button is read without its description.
      await tick();
      pointAt(empty);
      return;
    }
    const formaction = submitter?.getAttribute('formaction');
    if (formaction?.startsWith('?/publish')) publishing = true;
    else saving = true;
    // The surface goes read-only while the request runs, which drops its focus. An author who
    // saved from the keyboard gets the caret back if the attempt fails.
    const editorHadFocus = params.editorHasFocus();
    await params.commitDictionary();
    return async ({ result }) => {
      const destination = result.type === 'redirect' ? resolveRedirect(result.location) : null;
      if (destination?.onConcept) {
        // The save or publish went through: reload the document so the load and the dirty reset
        // run as they did when the form posted full-page. `saving` and `publishing` stay set, so
        // Save, Publish, and their shortcuts stay disabled while the navigation runs; the pageshow
        // listener clears them if the browser restores this page from its back-forward cache.
        // `leaving` keeps the leave guard quiet for a navigation the author just asked for.
        leaving = true;
        window.location.assign(destination.href);
        return;
      }
      saving = false;
      publishing = false;
      failedInPlace = true;
      const failure = result.type === 'failure' ? (result.data as ContentFormFailure | undefined) : undefined;
      // Focus returns only when it was left on nothing at settle time (the read-only surface dropped
      // it), so an author who moved to another field while the request ran keeps it there. A refusal
      // that names a field moves focus there instead, so the editor does not take it first.
      if (!failure?.field && editorHadFocus && (document.activeElement === document.body || document.activeElement === null)) {
        // Wait for the surface to take edits again before focusing it.
        await tick();
        params.focusEditor();
      }
      if (result.type === 'failure') {
        if (!failure?.error && !failure?.brokenLinks?.length) failureNotice = FAILURE_NOTICE;
        // Applies the failure's data as `form` without running a load.
        await applyAction(result);
        await tick();
        if (failure?.field) pointAtRefusedField(failure.field);
        return;
      }
      // An error result (a thrown fetch, an action that threw, a non-JSON answer) or a redirect away
      // from the entry: nothing to apply, and the error page applyAction would render replaces the
      // editor. A same-origin redirect off this concept is the guard sending an expired session to
      // sign in, which a retry here can never get past.
      if (destination) {
        failureNotice = SESSION_ENDED_NOTICE;
        signInHref = destination.href;
      } else {
        failureNotice = FAILURE_NOTICE;
      }
      // No new `form` arrives on this path, so the counter would not bump on its own. A repeat of
      // the same failure is announced again.
      params.reannounce();
    };
  };

  // Either in-flight submit disables both buttons, so a second click cannot fire a second POST
  // while the first is still pending.
  const busy = $derived(saving || publishing);

  // Dirty tracking. The body compares against the stored text, so an edited body that a refusal
  // returned still counts as unsaved. The uncontrolled sidebar fields flip a flag on any input
  // event, and the navigation a save triggers reloads the page, which resets both. The flag starts
  // true when the page loads from a refusal that returned the fields: they are unsaved, so Save has
  // to be there to send them again.
  const bodyDirty = $derived(params.getBody() !== data.body);
  let fieldsDirty = $state(untrack(() => form?.frontmatter !== undefined));
  const dirty = $derived(bodyDirty || fieldsDirty);
  const saveState = $derived(dirty ? 'Unsaved changes' : data.flash === 'saved' && !failedInPlace ? 'Saved' : '');
  // The one Save guard: every Save control and the Ctrl/Cmd+S chord read it. A running request
  // must not race a second one, and a clean saved page has nothing to save (a no-op save would
  // still cut a pending branch). A new entry has never been saved, so it is never clean.
  const saveBlocked = $derived(busy || (!dirty && !data.isNew));
  // Whether Publish has anything to take live: a body/field edit, a held draft branch, or a
  // brand-new entry that has never been saved. Otherwise the button is guarded rather than hidden
  // (the grounding survey: six of eight comparable editors keep Publish permanently visible), so
  // the control stays discoverable and its reason reaches assistive technology.
  const publishActionable = $derived(dirty || data.pending || data.isNew);
  // Without JavaScript the edit form posts full-page, so a validation fail() re-runs editLoad at the
  // POST's URL, not the page's original one. A browser resolves an action of only "?/save" against
  // the current document URL by replacing its whole query (RFC 3986 5.3), so `?new=1` would
  // otherwise vanish from the URL a fresh entry's first failed save reloads at: editLoad reads isNew
  // from the URL alone, so it would 404 instead of rendering the failure and the draft would be
  // lost. Carrying `&new=1` in the action itself keeps the flag in the URL a fail() re-render
  // actually sees. Both Publish buttons (desktop and mobile) submit this same form, so they carry it too.
  const saveFormAction = $derived(data.isNew ? '?/save&new=1' : '?/save');
  const publishFormAction = $derived(data.isNew ? '?/publish&new=1' : '?/publish');
  // The guarded reason, undefined while actionable so the button carries no extra title or
  // aria-label beyond its "Publish"/"Publishing…" text. The accessible name keeps the visible
  // "Publish" label in front of the reason (WCAG 2.5.3, label in name), so a focused guarded
  // button still announces what it is before why it is inactive; the title carries the bare
  // reason, since the tooltip renders beside the visible label.
  const publishGuardReason = $derived(publishActionable ? undefined : 'Nothing new to publish');
  const publishGuardName = $derived(publishActionable ? undefined : 'Publish: nothing new to publish');

  // Points the author at the field the server refused. The control is looked up among the form's
  // controls by `name` alone (`namedItem` would also match an `id`), so no name needs escaping; it
  // counts only when the name resolves to exactly one non-hidden control. It is revealed the way
  // onFormInvalid reveals one, then focused, and until the next input it is marked invalid and
  // described by the banner, so the reason is read with the field. An image or a reference submits
  // through hidden inputs, so its button, which carries the field's name, stands in for it. With
  // neither (a checkbox group, a nested key) the banner takes focus instead.
  function pointAtRefusedField(field: string) {
    const editForm = params.getEditForm();
    const named = editForm ? [...editForm.elements].filter((el) => (el as HTMLInputElement).name === field) : [];
    const found = named.length === 1 ? named[0] : null;
    const control =
      found instanceof HTMLInputElement || found instanceof HTMLTextAreaElement || found instanceof HTMLSelectElement
        ? found
        : null;
    const button = [...(editForm?.querySelectorAll<HTMLButtonElement>('button[data-cairn-field]') ?? [])].find(
      (el) => el.dataset.cairnField === field,
    );
    const target = control && control.type !== 'hidden' ? control : button;
    if (target) pointAt(target);
    else document.getElementById(ERROR_BANNER_ID)?.focus();
  }

  // Reveals a refused control, describes it by the banner, and focuses it.
  function pointAt(control: RefusableControl) {
    // ARIA has no invalid state for a button. A collapsed row opens itself on an `invalid` event
    // from inside it, which the browser fires for an input and never for a button.
    // The attribute gives the button the red outline that a refused input takes from its state,
    // because the browser draws no focus ring after a pointer click on Save.
    if (control instanceof HTMLButtonElement) {
      control.dispatchEvent(new Event('invalid'));
      control.setAttribute('data-cairn-refused', '');
    } else control.setAttribute('aria-invalid', 'true');
    if (control.closest('aside')) params.revealDetails();
    else params.revealWrite();
    control.setAttribute('aria-describedby', [...otherDescriptions(control), ERROR_BANNER_ID].join(' '));
    control.addEventListener('input', unpoint);
    pointed = control;
    control.focus();
  }

  function otherDescriptions(control: RefusableControl): string[] {
    return (control.getAttribute('aria-describedby') ?? '').split(/\s+/).filter((id) => id && id !== ERROR_BANNER_ID);
  }

  // Takes back what pointAt set and the reason shown with it, once the author edits the control or
  // tries again.
  function unpoint() {
    requiredReason = '';
    spokenReason = '';
    if (!pointed) return;
    pointed.removeEventListener('input', unpoint);
    pointed.removeAttribute('aria-invalid');
    pointed.removeAttribute('data-cairn-refused');
    const rest = otherDescriptions(pointed);
    if (rest.length) pointed.setAttribute('aria-describedby', rest.join(' '));
    else pointed.removeAttribute('aria-describedby');
    pointed = null;
  }

  // The `input` listener's counterpart for a button, which fires no such event. A reason this page
  // gave holds until its field is filled or gone. The field reports its change before its button
  // re-renders, so this runs after a render.
  function settleButton() {
    if (requiredReason && pointed?.isConnected && pointed.hasAttribute('data-cairn-required')) return;
    unpoint();
  }

  // Whether leaving now would lose an edit. A successful save's reload passes through because the
  // submit callback sets leaving first, and a non-edit POST's because leaving does. While the
  // request is in flight busy covers the guard.
  const guardsLeave = () => dirty && !busy && !leaving;

  // The SvelteKit half of the leave guard, registered during the caller's component init
  // (beforeNavigate wraps onMount) and unregistered on destroy.
  beforeNavigate((navigation) => {
    // A full-page unload (refresh, tab close, external link): per SvelteKit semantics, cancel()
    // on a leave navigation is what asks the browser for its native dialog, so no confirm()
    // there or two prompts would stack. The beforeunload listener below is deliberate
    // belt-and-braces, not the dialog's source.
    if (guardsLeave() && (navigation.willUnload || !confirm('You have unsaved changes. Leave anyway?'))) {
      navigation.cancel();
    }
  });

  // The browser half of the leave guard. The handlers read the current values at event time, so
  // the effect itself tracks nothing and runs once.
  $effect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (guardsLeave()) e.preventDefault();
    };
    // A page the browser restores from its back-forward cache comes back exactly as it left, mid
    // navigation: a successful save kept Save and Publish disabled and the leave guard off for the
    // reload it started. A restored page is editable again, so clear them all.
    const stopPageShow = resetOnPageShow(() => {
      saving = false;
      publishing = false;
      leaving = false;
      discarding = false;
    }, whenRestored);
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      stopPageShow();
    };
  });

  return {
    /** True while a save runs. */
    get saving() {
      return saving;
    },
    /** True while a publish runs. */
    get publishing() {
      return publishing;
    },
    /** True while either request runs. */
    get busy() {
      return busy;
    },
    /** True while the discard request runs. */
    get discarding() {
      return discarding;
    },
    /** True once a save or publish failed, or stopped unsent, without leaving the page. */
    get failedInPlace() {
      return failedInPlace;
    },
    /** The editor's wording for a failure the server did not word, or empty. */
    get failureNotice() {
      return failureNotice;
    },
    /** Why the last attempt stopped before it was sent, or empty. No live region reads it. */
    get requiredReason() {
      return requiredReason;
    },
    /** The reason a save stopped when focus was already on the field's button, or empty. */
    get spokenReason() {
      return spokenReason;
    },
    /** Whether a later attempt stopped before it was sent, which makes the last action's failure old. */
    get formSuperseded() {
      return !!form && form === supersededForm;
    },
    /** The sign-in page an expired session's redirect named, or empty. */
    get signInHref() {
      return signInHref;
    },
    /** True when the body or a details field differs from what the page loaded with. */
    get dirty() {
      return dirty;
    },
    /** The band's save-state text: "Unsaved changes", "Saved", or empty. */
    get saveState() {
      return saveState;
    },
    /** True when no Save control may submit. */
    get saveBlocked() {
      return saveBlocked;
    },
    /** True when Publish has something to take live. */
    get publishActionable() {
      return publishActionable;
    },
    /** The edit form's action. */
    get saveFormAction() {
      return saveFormAction;
    },
    /** The Publish buttons' formaction. */
    get publishFormAction() {
      return publishFormAction;
    },
    /** The guarded Publish button's title, or undefined while it is actionable. */
    get publishGuardReason() {
      return publishGuardReason;
    },
    /** The guarded Publish button's accessible name, or undefined while it is actionable. */
    get publishGuardName() {
      return publishGuardName;
    },
    onEditSubmit,
    /**
     * Cancel a guarded Publish click: aria-disabled blocks nothing by itself, so a guarded click
     * must stop the button's default action before it submits the form.
     */
    onPublishClick(e: MouseEvent) {
      if (!publishActionable) e.preventDefault();
    },
    /** The form's input listener: any frontmatter edit marks the fields dirty. */
    onFormInput(e: Event) {
      const target = e.target as Element | null;
      // Two kinds of input event bubble through the form without being frontmatter edits: the link
      // picker's search box (its dialog sits in the toolbar snippet) and the editing surface's
      // contenteditable. Skipping the surface keeps body edits owned by bodyDirty, so undoing back
      // to the committed text reads clean again.
      if (target?.closest('dialog, #cairn-pane-write')) return;
      fieldsDirty = true;
    },
    /** Mark the details fields dirty without an input event, for a field that writes hidden inputs. */
    markFieldsDirty() {
      fieldsDirty = true;
      if (pointed instanceof HTMLButtonElement) void afterRender(settleButton);
    },
    /**
     * The form's capture-phase invalid listener. An invisible control cannot take the browser's
     * validation report, so the browser would cancel the save with no message. This reveals the
     * surface that holds the invalid control (the Write pane, or the details panel when that
     * control is the first invalid one) before the report fires.
     */
    onFormInvalid(e: Event) {
      const target = e.target as Element | null;
      if (target?.closest('aside')) {
        // Open Details only for the control the browser is about to focus, the first invalid one in
        // the form. A title that is also invalid sits earlier and keeps focus, so a narrow screen
        // is not covered by the panel over the field the report points at.
        const first = params.getEditForm()?.querySelector('input:invalid, textarea:invalid, select:invalid');
        if (first === target) params.revealDetails();
        return;
      }
      params.revealWrite();
    },
    /** Stand the leave guard down for a non-edit POST (discard, delete, rename) that navigates away. */
    markLeaving() {
      leaving = true;
    },
    /** Record a Discard submit: the leave guard stands down and the button shows its working state. */
    markDiscarding() {
      leaving = true;
      discarding = true;
    },
  };
}

/** What a Save and guarded-Publish pair reads: the band's pair and the bottom bar's. */
export type EditSubmitPair = Pick<
  ReturnType<typeof createEditSubmit>,
  | 'dirty'
  | 'saveBlocked'
  | 'busy'
  | 'saving'
  | 'publishing'
  | 'publishActionable'
  | 'publishFormAction'
  | 'publishGuardReason'
  | 'publishGuardName'
  | 'onPublishClick'
>;
