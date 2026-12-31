<!--
@component
The differentiated editor: the per-concept frontmatter form (from `data.fields`) beside the
markdown editor and a live, design-accurate preview. The whole surface is one form posting to the
`?/save` action. The title field is hoisted above the editor card as the document title; the
remaining fields group behind the Details slide-over (a fixed panel below the band, toggled from
the band's Details trigger or Ctrl+.) under Details, Visibility (the draft boolean as the Hidden
toggle), and Address (the slug with the Change address trigger). The toolbar's Write/Preview tabs
swap the editing surface for the rendered preview inside the same card; every visit lands on
Write. Preview renders inside a sandboxed iframe that links the site's stylesheets (the
adapter's `preview` knob), takes the full content width (the sidebar hides until Write), and
sizes to a persisted device width picked from the toolbar's capsule. A sticky glass header
carries the breadcrumb, the status badges, the save-state indicator,
and the lifecycle actions: Save, Publish (always present, riding the same form via formaction;
guarded rather than hidden when there is nothing new to publish), and an overflow menu for
Discard and Delete. One feedback strip under the header carries the
transient flashes, and the editor card's footer is the writing-environment strip: the word
count, the Prose/Wide posture pair, and the focus and typewriter toggles (the toolbar's
persistent "?" carries Markdown help).

Save and Publish submit through `use:enhance`, so a failed request never replaces the page or the
author's text. A `fail()` result is applied as `form` with no load. A thrown action, a non-JSON
answer, or a redirect off the entry's concept leaves the page alone and shows a notice; a same-origin
redirect off the concept (an expired session sent to sign-in) shows "Your session ended" with a
sign-in link, any other such failure "That did not go through". A save or publish that redirects
onto the concept reloads the document. Pending personal-dictionary words commit before the request
is sent, fail-closed under a deadline, so a dictionary failure never blocks the save. The preview
frame is sandboxed, so a `hydrate` component shows its `build()` fallback there, never the live
island.
@beta
-->
<script lang="ts">
  import { flushSync, untrack } from 'svelte';
  import { enhance } from '$app/forms';
  import { page } from '$app/state';
  import { building } from '$app/env';
  import ImageIcon from '@lucide/svelte/icons/image';
  import { useTopbar } from './topbar-context.js';
  import AdminDialog from './AdminDialog.svelte';
  import CsrfField from './CsrfField.svelte';
  import MarkdownEditor, { type EditorApi } from './MarkdownEditor.svelte';
  import ComponentInsertDialog, { insertableDefs } from './ComponentInsertDialog.svelte';
  import LinkPicker from './LinkPicker.svelte';
  import FragmentPicker from './FragmentPicker.svelte';
  import WebLinkDialog from './WebLinkDialog.svelte';
  import MediaInsertPopover from './MediaInsertPopover.svelte';
  import MediaFigureControl from './MediaFigureControl.svelte';
  import DeleteDialog from './DeleteDialog.svelte';
  import RenameDialog from './RenameDialog.svelte';
  import MarkdownHelpDialog from './MarkdownHelpDialog.svelte';
  import ShortcutsDialog from './ShortcutsDialog.svelte';
  import TidyReview from './TidyReview.svelte';
  import { cairnLinkCompletionSource } from './link-completion.js';
  import { type FigureRole, type FormatKind } from './markdown-format.js';
  import { deviceLabel } from './preview-doc.js';
  import { directiveLineKind, findInlineDirectives } from './markdown-directives.js';
  import type { BlockRegistry } from '../render/registry.js';
  import type { IconSet } from '../render/glyph.js';
  import type { ContentFormFailure, EditData } from '../sveltekit/content-routes.js';
  import type { SiteRender } from '../site/types.js';
  import { FRAGMENTS_CONCEPT_ID } from '../content/concepts.js';
  import type { MediaEntry } from '../media/manifest.js';
  import { mediaLibraryEntry } from '../media/library-entry.js';
  import { useMediaUrl } from '../admin-toolkit/media-url.js';
  import { useCsrfToken } from './client-action.js';
  import type { DiagnosticCounts } from './editor-diagnostics-announcer.js';
  import { createEditorPreferences } from './editor-preferences.svelte.js';
  import { createTidyController } from './tidy-controller.svelte.js';
  import { createFigureEditor } from './figure-editor.svelte.js';
  import { createDictionaryCommit } from './edit-dictionary.js';
  import { createEditPreview } from './edit-preview.svelte.js';
  import { createBlockEdit } from './edit-block.svelte.js';
  import { createEditNotices } from './edit-notices.svelte.js';
  import { createEditSubmit } from './edit-submit.svelte.js';
  import EditDesk from './EditDesk.svelte';
  import EditFooter from './EditFooter.svelte';
  import EditActionBar from './EditActionBar.svelte';
  import EditNotices from './EditNotices.svelte';
  import EditDetails from './EditDetails.svelte';
  import EditInsertControls from './EditInsertControls.svelte';
  import { checkLength } from './FieldInput.svelte';

  interface Props {
    /** The edit load's data, plus the site name for the heading. */
    data: EditData & { siteName: string };
    /** The site's block registry, for the insert palette. */
    registry?: BlockRegistry;
    /** The site's design-accurate render pipeline; the preview pane renders its output, which the floored pipeline already sanitized. */
    render?: SiteRender;
    /** The site's icon set, for the guided form's icon fields. */
    icons?: IconSet;
    /** The last content action's failure: the save guard's broken links, the delete guard's
     *  inbound linkers, or a rename refusal, each carrying the shared `error` summary. */
    form?: ContentFormFailure | null;
    /**
     * The spellcheck posture a mounting context owns, for a host that renders the editing surface
     *  outside a real editing session (the reproductions seam mounts several on one page). Present,
     *  it wins over the stored per-browser preference and the footer toggle, so `false` opens an
     *  editor that never starts the spellcheck Worker or fetches its wasm and dictionary. Absent,
     *  the author's preference decides exactly as before.
     */
    spellcheckOverride?: boolean;
  }

  let { data, registry, render, icons, form, spellcheckOverride }: Props = $props();

  // The entry this surface is editing. CairnAdmin keys the mount on the same value, so a hop to
  // another entry mounts a fresh screen and every field below starts from that entry's data.
  const entryKey = $derived(data.conceptId + '/' + data.id);

  // The topbar context portal (CairnAdminShell owns the holder). The desk snippet below renders EditDesk,
  // the document's status and action clusters; this effect registers it into the band on mount and
  // nulls it on teardown, so CairnAdmin's view switch (which unmounts EditPage) clears the band.
  // The holder is absent only when EditPage renders outside CairnAdminShell (it always renders inside
  // it in the app); the optional chaining keeps that case inert.
  const topbar = useTopbar();
  // The narrow-width theme-toggle fold (audit finding 2): CairnAdminShell mirrors the live theme
  // and its toggle into the same holder, in the reverse direction from desk/zen above, so the
  // EditDesk's overflow menu can offer the control the shell hides past its width cutoff.
  const themeToggleFold = $derived(topbar?.toggleTheme);
  const currentTheme = $derived(topbar?.theme);
  $effect(() => {
    if (!topbar) return;
    topbar.desk = desk;
    // Zen drops the band: CairnAdminShell reads this flag to remove the whole topbar element, so the
    // desk's clusters and CairnAdminShell's chrome (the drawer toggle, the breadcrumb) all slide
    // away together. The effect tracks `zen`, so a toggle reaches the band live.
    topbar.zen = prefs.zen;
    return () => {
      topbar.desk = null;
      topbar.zen = false;
    };
  });

  // `body` is local editor state seeded once; it diverges as the user types. A blocked save returns
  // the author's edited markdown as form.body, so seed from that when present to keep the edits and
  // the broken link they were told to fix. On the success and delete-refused paths form carries no
  // body, so it falls back to the committed data.body. untrack() captures the initial value without
  // subscribing to future prop changes.
  let body = $state(untrack(() => form?.body ?? data.body));
  // The field values the form renders, seeded once like `body`. A refused save returns every
  // submitted field, and that record replaces the stored one whole: a field the author cleared can
  // be missing from it, and a merge would bring the stored value back.
  const frontmatter = untrack(() => form?.frontmatter ?? data.frontmatter);
  // The save and publish requests, the dirty tracking and the one Save guard, the refused-field
  // pointer, and the leave guard (edit-submit.svelte.ts). Built here, during init, so its
  // beforeNavigate registers. The `.cm-` reads stay in this file, so the module takes them as
  // callbacks.
  const submit = createEditSubmit({
    getData: () => data,
    getForm: () => form,
    getBody: () => body,
    getEditForm: () => editForm,
    editorHasFocus: () => !!editorCard?.querySelector('.cm-editor')?.contains(document.activeElement),
    focusEditor: () => editor?.focus(),
    commitDictionary: () => dictionary.commit(),
    reannounce: () => notices.reannounce(),
    revealDetails,
    revealWrite: () => {
      if (preview.mode !== 'write') flushSync(() => preview.setMode('write'));
    },
  });

  // The edit form element, for the Ctrl/Cmd+S shortcut's requestSubmit.
  let editForm = $state<HTMLFormElement | null>(null);
  // The header's Publish submitter, for the Ctrl/Cmd+Shift+S shortcut: requesting submit through it
  // carries the ?/publish formaction and trips the busy flags down the existing submit path. Publish
  // always renders now, so this ref always exists; the chord guards on publishActionable itself,
  // the same condition the button's aria-disabled reads.
  let publishButton = $state<HTMLButtonElement | null>(null);
  // The hidden Publish submitter inside the form, which stays mounted under zen when the visible
  // ones are not. The chord falls back to it only when no visible Publish is mounted.
  let zenPublishButton = $state<HTMLInputElement | null>(null);


  // The page-wide keyboard chords. The handler reads the current values at event time, so the
  // effect itself tracks nothing and runs once.
  $effect(() => {
    // Guard-clause style on purpose: see src/tests/unit/peer-deps.test.ts for the correctness
    // floor this shape guards, which the ^5.56.10 peer range now sits comfortably above.
    const onWindowKeydown = (e: KeyboardEvent) => {
      // Escape precedence, top to bottom: an open dialog claims Escape natively, so step aside
      // when one is up. Otherwise the details slide-over closes first (it is a region, not
      // a dialog, so it has no native light-dismiss), and only when no panel is open does Escape
      // exit zen. So under zen with the panel open, the first Escape closes the panel and the
      // second exits zen, which keeps the two affordances independent.
      if (e.key === 'Escape' && (detailsOpen || prefs.zen)) {
        const inDialog = !!(e.target as Element | null)?.closest?.('dialog');
        if (inDialog) return;
        e.preventDefault();
        if (detailsOpen) closeDetails();
        else setZen(false);
        return;
      }
      if (!(e.ctrlKey || e.metaKey)) return;
      const key = e.key.toLowerCase();
      // The page-wide chords never act on a surface the author cannot see: a save, publish, mode
      // flip, or focus toggle from inside an open modal is suppressed the same way.
      const inDialog = !!(e.target as Element | null)?.closest?.('dialog');
      // Ctrl+/ opens the shortcuts sheet, the third discoverability surface. It reads off e.key so
      // it survives the shifted glyph differences across layouts, and it stays clear of dialogs the
      // same way the other chords do (the sheet is itself a dialog, so opening from inside one would
      // stack modals over a surface the author cannot see).
      if (!e.shiftKey && !e.altKey && e.key === '/') {
        e.preventDefault();
        if (inDialog) return;
        shortcutsDialog?.open();
        return;
      }
      if (e.shiftKey && key === 's') {
        // Publish rides the header's Publish submitter so the ?/publish formaction and the busy
        // flags follow the existing submit path; the chord mirrors the button's guard
        // (publishActionable), so it no-ops when there is nothing new to publish.
        e.preventDefault();
        if (submit.busy || inDialog || !submit.publishActionable) return;
        editForm?.requestSubmit(publishButton ?? zenPublishButton);
        return;
      }
      if (e.altKey && key === 'p') {
        e.preventDefault();
        if (inDialog) return;
        preview.setMode(preview.mode === 'write' ? 'preview' : 'write');
        return;
      }
      if (e.shiftKey && key === 'f') {
        e.preventDefault();
        if (inDialog) return;
        prefs.setFocusMode(!prefs.focusMode);
        return;
      }
      // Ctrl+Shift+. toggles zen (the bindings' zen key); the period reads off e.key. This sits
      // before the Ctrl+. panel block so the shifted chord is not mistaken for the panel toggle.
      if (e.shiftKey && !e.altKey && e.key === '.') {
        e.preventDefault();
        if (inDialog) return;
        setZen(!prefs.zen);
        return;
      }
      // Ctrl+. toggles the details slide-over (the bindings' panel key); the period reads off
      // e.key with no shift or alt.
      if (!e.shiftKey && !e.altKey && e.key === '.') {
        e.preventDefault();
        if (inDialog) return;
        toggleDetails();
        return;
      }
      if (e.shiftKey || e.altKey) return;
      if (key !== 's') return;
      // Always claim the shortcut so the browser's save-page dialog never opens over the admin.
      e.preventDefault();
      // Gate the submit itself on the Save guard, and on an open modal: a save from inside one
      // would act on a surface the author cannot see.
      if (submit.saveBlocked || inDialog) return;
      editForm?.requestSubmit();
    };
    window.addEventListener('keydown', onWindowKeydown);
    return () => window.removeEventListener('keydown', onWindowKeydown);
  });
  // The discard confirm, on the DeleteDialog pattern: an AdminDialog holding the POST form.
  let discardDialog = $state<AdminDialog | null>(null);
  // The Write/Preview pane, the device width, and the debounced render (edit-preview.svelte.ts).
  // Preview is read-only, so `insertDisabled` below reads its mode with the tidy and busy flags.
  const { base: mediaBase } = useMediaUrl();
  const preview = createEditPreview({
    getData: () => data,
    getBody: () => body,
    getRender: () => render,
    getUploadedRecords: () => uploadedRecords,
    getMediaBase: () => mediaBase,
    getEntryKey: () => entryKey,
  });
  // The writing modes (focus, typewriter, spellcheck), the prose/markup surface posture, and
  // zen: storage-backed per-browser preferences, owned by editor-preferences.svelte.ts.
  const prefs = createEditorPreferences();
  // What the editor actually runs with: a mounting context's override when it supplies one, this
  // page's preference otherwise. The stored read below and the footer toggle keep writing the
  // author's value, so removing the override restores exactly what the author chose.
  const spellcheck = $derived(spellcheckOverride ?? prefs.ownSpellcheck);
  // Whether this page offers the spellcheck flip at all. Under an override it does not: the toggle
  // would announce an aria-pressed state it cannot change (WCAG 4.1.2) and would overwrite the
  // author's stored preference on the way. Both faces gate on this, the card footer's toggle and
  // the below-sm overflow pick, which is the only one a phone editor can reach.
  const offersSpellcheckToggle = $derived(spellcheckOverride === undefined);

  // The CSRF token getter from the admin layout context.
  const csrf = useCsrfToken();
  // The personal-dictionary words added this session, shared with MarkdownEditor's lint source and
  // committed before each save (edit-dictionary.ts).
  const dictionary = createDictionaryCommit({
    getActionUrl: () => `/admin/${data.conceptId}/${data.id}?/dictionaryAdd`,
    getCsrf: () => csrf?.(),
  });
  function setZen(on: boolean) {
    // Entering zen hides the band, the document title, the toolbar strip, and the footer. Focus on
    // any of those (a band action like Publish, a strip button, the title input, a footer toggle)
    // would strand on a detached node when its host leaves the DOM, so move focus into the editing
    // surface first. The surface (.cm-editor) and the exit chip are all that survive, so any focus
    // outside the surface is about to hide. Reading activeElement before the DOM updates is what
    // tells a hiding control from the surviving one. This DOM read must precede the zen flip
    // below (editor-preferences.svelte.ts owns the flag and its storage, not the DOM
    // choreography: check:cm-internals only allowlists this file for `.cm-` reads).
    const surface = editorCard?.querySelector('.cm-editor');
    const focusHides = on && !surface?.contains(document.activeElement);
    prefs.setZen(on);
    if (focusHides) {
      // flushSync applies the zen layout (the strip and footer leave the DOM) before we reach for
      // the surface, so the focus call lands on the now-sole interactive region.
      flushSync();
      (editorCard?.querySelector('.cm-content') as HTMLElement | null)?.focus();
    }
  }
  // The one holder for the buffer-scoped EditorApi registerEditor hands back on mount (the holder
  // collapse; docs/internal/engine-rulings.md, `audit-admin-markdowneditor`). Null before the
  // editor mounts and, identity-guarded, from the moment it is destroyed (see `bindEditorGrant`
  // below and MarkdownEditor's `registerEditor` doc). Every consumer below reads through it with
  // an optional chain, so each stays a no-op (or its declared default) until a live grant exists,
  // the same as when each capability had its `$state.raw` holder.
  let editor = $state.raw<EditorApi | null>(null);

  /** Builds one `registerEditor` handler for a single `MarkdownEditor` mount, so revocation stays
   *  identity-guarded: every `MarkdownEditor` mount gets its fresh call to
   *  this factory (proven non-reactive, so it runs exactly once per mount, never re-invoked for an
   *  unrelated reactive update on the parent), and the closure it returns remembers only the api
   *  reference IT granted. On mount it both records that reference and updates the shared holder;
   *  on the matching destroy's `null` delivery it clears the holder only when `editor` is still
   *  the exact reference this closure granted (a reference compare), so a stale destroy from a
   *  superseded instance, arriving after a newer instance has already registered, no-ops instead
   *  of clobbering the live grant. A destroy with no prior grant (SSR teardown, or a remount torn
   *  down before its async mount ever registered) also no-ops, since `granted` stays null. */
  function bindEditorGrant(): (api: EditorApi | null) => void {
    let granted: EditorApi | null = null;
    return (api) => {
      if (api) {
        granted = api;
        editor = api;
      } else if (granted && editor === granted) {
        editor = null;
      }
    };
  }

  function insert(text: string) {
    editor?.insert(text);
  }
  // The editor's range-replace seam; the dialog's Update routes through it to overwrite an edited
  // block's source span.
  function replaceRange(from: number, to: number, text: string) {
    editor?.replaceRange(from, to, text);
  }
  // The editor's select-range seam; the needs-alt notice's jump control routes through it to land
  // the author on an image that lacks alt.
  function selectRange(from: number, to: number) {
    editor?.selectRange(from, to);
  }
  function insertLink(href: string, title: string) {
    editor?.insertLink(href, title);
  }
  // The editor's current selection; the web link dialog reads it for the Text field's default.
  function getSelection(): string {
    return editor?.getSelection() ?? '';
  }
  // The editor's selection transform.
  function format(kind: FormatKind) {
    editor?.format(kind);
  }

  // The tidy request/review/undo flow, out of this shell (tidy-controller.svelte.ts):
  // every read it needs is a getter, since `data` is replaced when the page reloads and
  // `editor`'s $state.raw grant would lose reactivity if passed by value.
  const tidyController = createTidyController({
    getEditor: () => editor,
    getBody: () => body,
    getConceptId: () => data.conceptId,
    getId: () => data.id,
    getTidy: () => data.tidy,
    getCsrf: () => csrf?.(),
  });
  // The insert controls disable in Preview (read-only), while a tidy review is open (the author
  // cannot edit underneath a pending review, the same posture Preview takes), and while a save or
  // publish is in flight. The surface's read-only state does not stop a programmatic transaction,
  // so an insert dispatched mid-request would land after the text was sent and be dropped by the
  // reload a success ends in.
  const insertDisabled = $derived(preview.mode === 'preview' || tidyController.tidyMode || submit.busy);

  // The three tidy status dialogs (working, no-op, message). Each opens as a modal through its
  // AdminDialog the way TidyReview does, so the focus trap, Escape, and inert background come from the
  // platform. The $effect below opens each when its flag flips, and the {#if} unmounts it when the flag clears; the
  // {#if} mounts the element, so the ref is set before the effect reads it. The dialog refs stay here
  // (a `.svelte.ts` module has no template to bind:this into); tidyController owns only the flags.
  let tidyWorkingDialog = $state<AdminDialog | null>(null);
  let tidyNoopDialog = $state<AdminDialog | null>(null);
  let tidyMessageDialog = $state<AdminDialog | null>(null);
  $effect(() => {
    if (tidyController.tidyBusy) tidyWorkingDialog?.open();
  });
  $effect(() => {
    if (tidyController.tidyNoop) tidyNoopDialog?.open();
  });
  $effect(() => {
    if (tidyController.tidyMessage) tidyMessageDialog?.open();
  });

  // A no-op placeholder api so the editor object handed to the popover is never null before the
  // editor registers its real one on mount. The type is referenced inline, never through a static
  // `import type ... from`, so no static edge to the dynamically imported editor-placeholder module
  // sits in this component (the editor-boundary test bars that edge by a textual `from` scan).
  const noopPlaceholders: import('./editor-placeholder.js').ImagePlaceholderApi = {
    begin: () => 0,
    progress: () => {},
    resolveTo: () => {},
    cancel: () => {},
  };

  // The media insert seams the popover drives for its optimistic upload loop: the caret anchor,
  // the focus restore, the placeholder api, and the direct insert of a picked image. Each reads
  // through the single `editor` grant, so it is a no-op or its default until a live grant exists.
  const editorApi = $derived({
    caretCoords: () => editor?.caretCoords() ?? null,
    focus: () => editor?.focus(),
    placeholders: editor?.imagePlaceholders ?? noopPlaceholders,
    insertImage: (alt: string, ref: string) => editor?.insertImage(alt, ref),
  });

  // The headless media insert popover, opened from the toolbar control, paste, or drop.
  let mediaPopover = $state<MediaInsertPopover | null>(null);

  // DetailsPanel owns the hero fields' refs (for the needs-alt notice's "Add alt text" action,
  // exposed through EditDetails as focusHeroAlt); this holds only their reported needs-alt
  // signals, keyed by field name. A hero is a frontmatter value with no body offset, so its needs-alt signal comes from
  // the field rather than the body scanner. The notices module reads only the names the concept's
  // image fields declare.
  let heroNeedsAlt = $state<Record<string, boolean>>({});
  // The details slide-over, for its focusClose and focusHeroAlt.
  let details = $state<EditDetails | null>(null);

  // The server-owned records from each successful upload this session. They ride the save form as
  // the hidden `media` field, so the save action merges them into media.json.
  let uploadedRecords = $state<MediaEntry[]>([]);
  // A headless dialog instance, typed structurally over its exported open() (the linkPicker idiom).
  type DialogHandle = { open: () => void };
  // The toolbar's insert dialogs. Each holds its <form>, so they mount outside the edit form
  // (a form nested in a form is invalid HTML the parser repairs by dropping the outer tag, which
  // breaks SSR and hydration); EditInsertControls renders plain triggers that open them here.
  let webLinkDialog = $state<DialogHandle | null>(null);
  let linkPicker = $state<DialogHandle | null>(null);
  let fragmentPicker = $state<DialogHandle | null>(null);
  // The insert dialog binds the full instance, not the bare DialogHandle: the Edit-block control
  // drives editComponent(def, values, range) on it, beyond the shared open().
  let insertDialog = $state<ComponentInsertDialog | null>(null);
  // The lifecycle dialogs, opened from the header's overflow menu.
  let deleteDialog = $state<{ open: (origin?: HTMLElement | null) => void } | null>(null);
  let renameDialog = $state<DialogHandle | null>(null);
  // The Markdown cheat sheet, opened from the editor card's footer.
  let helpDialog = $state<DialogHandle | null>(null);
  // The keyboard shortcuts sheet, opened from anywhere on the desk by Ctrl+/.
  let shortcutsDialog = $state<DialogHandle | null>(null);

  // Whether the registry offers anything insertable, the same condition the insert dialog lists
  // by, so the toolbar trigger and the dialog appear and disappear together.
  const hasComponents = $derived(insertableDefs(registry).length > 0);

  // The fragment picker's toolbar trigger appears only when the site declares a fragments concept
  // (fragmentTargets is not null) and this entry is not itself a fragment. A fragment cannot
  // include another fragment, which the save action already refuses; hiding the affordance mirrors
  // that rule rather than offering a control the save would bounce.
  const fragmentPickerAvailable = $derived(data.fragmentTargets !== null && data.conceptId !== FRAGMENTS_CONCEPT_ID);

  // What sits at the editor caret, as MarkdownEditor reports it, and the Edit-block control that
  // reopens a block in its form (edit-block.svelte.ts). The figure editor reads the media image at
  // the caret through it.
  const blockEdit = createBlockEdit({
    getRegistry: () => registry,
    getInsertDisabled: () => insertDisabled,
    getInsertDialog: () => insertDialog,
  });
  // The figure control's host dialog, opened by the toolbar control. Mounted outside the edit form
  // (a form nested in a form is invalid HTML), the Edit-block dialog pattern. Kept here, not in
  // figure-editor.svelte.ts: a `.svelte.ts` module has no template to bind:this a ref into.
  let figureDialog = $state<AdminDialog | null>(null);
  // The Figure control's availability, label, and open-dialog prefill, which carries the decorative
  // read (out of this shell, figure-editor.svelte.ts). Writes reach the buffer through
  // editor?.replaceRange/selectRange only; the module never touches figureDialog, so the shell
  // wrappers below still own open() and close() around it.
  const figureEditor = createFigureEditor({
    getEditor: () => editor,
    getMediaAtCaret: () => blockEdit.mediaAtCaret,
    getBody: () => body,
    getInsertDisabled: () => insertDisabled,
  });
  // Open the figure control over the media image at the caret: prepare the prefill through
  // figureEditor, then show the dialog it renders from. figureEditor never touches figureDialog
  // itself (see its doc comment), so the shell composes the DOM call around the state prep, the
  // same split setZen uses for its DOM choreography.
  function openFigure() {
    figureEditor.openFigure();
    if (figureEditor.figurePrefill) figureDialog?.open();
  }
  // Apply the control's choice, then close: figureEditor writes through the editor seam, the shell
  // closes the dialog (its native `close` event then clears the prefill through onclose below).
  function applyFigure(choice: { caption: string; role: FigureRole | null }) {
    figureEditor.applyFigure(choice);
    figureDialog?.close();
  }
  // Unwrap the figure back to its bare image, then close, the same split as applyFigure.
  function unwrapFigureAction() {
    figureEditor.unwrapFigureAction();
    figureDialog?.close();
  }

  // Tracks the sm breakpoint live (CairnAdminShell's matchesLg/matchesXl pattern). Both the
  // band's lifecycle pair and the bottom action bar render unconditionally at every width, so
  // paint is governed by the responsive display utilities alone and the first paint on a phone
  // is the narrow composition with no post-mount swap. `narrow` drives which branch is reachable:
  // the inactive one carries `inert`, which removes it from the accessibility tree and from
  // role-based locators regardless of which branch CSS happens to show, so exactly one Save and
  // one Publish control is ever reachable. Defaults false (matching the wide composition's
  // rendering at first paint); the effect corrects it once mounted.
  let narrow = $state(false);
  $effect(() => {
    if (!window.matchMedia) return;
    const query = window.matchMedia('(max-width: 639.98px)');
    narrow = query.matches;
    const onChange = () => (narrow = query.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  });

  // The details slide-over. EditDetails below carries the frontmatter groups; it stays physically
  // inside the edit form (so the uncontrolled fields submit) but presents as a fixed panel under
  // the band, hidden when closed so it leaves the a11y tree and the tab order while its
  // display:none fields still post. Focus moves into the panel on open and returns to the trigger
  // on close, the region-with-focus-management pattern (the a11y reviewer adjudicates region vs
  // dialog at the pass gate).
  let detailsOpen = $state(false);
  let detailsTrigger = $state<HTMLButtonElement | null>(null);
  // The control that opened the panel, so close returns focus to one a reader can see: below sm the
  // standalone trigger is display:none and cannot take focus, so the More actions item passes its
  // own trigger. Null when the chord opened it, which falls back to the standalone trigger.
  let detailsOrigin: HTMLElement | null = null;
  function openDetails(origin?: HTMLElement | null) {
    detailsOrigin = origin ?? null;
    // flushSync removes the panel's `hidden` attribute synchronously; a hidden element cannot
    // take focus, so the close button must be visible before we move focus to it.
    flushSync(() => (detailsOpen = true));
    details?.focusClose();
  }
  // Open the panel synchronously, so a field inside it can take focus this tick.
  function revealDetails() {
    if (!detailsOpen) flushSync(() => (detailsOpen = true));
  }
  function closeDetails() {
    detailsOpen = false;
    (detailsOrigin ?? detailsTrigger)?.focus();
    detailsOrigin = null;
  }
  function toggleDetails(origin?: HTMLElement | null) {
    if (detailsOpen) closeDetails();
    else openDetails(origin);
  }

  // The notices, banners, and live-region messages (edit-notices.svelte.ts). The hero rows open
  // the details panel before focusing an alt input, which a hidden panel cannot take.
  const notices = createEditNotices({
    getData: () => data,
    getForm: () => form,
    getFormSuperseded: () => submit.formSuperseded,
    getBody: () => body,
    setBody: (next) => (body = next),
    getFailedInPlace: () => submit.failedInPlace,
    getFailureNotice: () => submit.failureNotice,
    getSpokenReason: () => submit.spokenReason,
    getHeroNeedsAlt: () => heroNeedsAlt,
    // A prerendered route cannot depend on a query string, so SvelteKit throws on this read while
    // building. A real SSR request still reads the flags.
    getRedirectFlag: (key) => (building ? null : page.url.searchParams.get(key)),
    selectRange,
    revealDetails,
    focusHeroAlt: (name) => details?.focusHeroAlt(name),
  });
  // One line of body text reduced to its prose: inline directives drop wholesale, then the
  // markdown marker characters become spaces. Spacing rather than deleting keeps "[text](url)"
  // as two words instead of mashing the link text into its destination, so a link counts its
  // text plus its URL and the count never undercounts prose.
  function proseOnly(line: string): string {
    let out = '';
    let cursor = 0;
    for (const { from, to } of findInlineDirectives(line)) {
      out += line.slice(cursor, from);
      cursor = to;
    }
    out += line.slice(cursor);
    return out.replace(/[*_~`[\]()#]/g, ' ');
  }

  // The editor footer's word count, over the local body so it tracks every keystroke. Directive
  // machinery lines and table rows are dropped first and the inline syntax stripped, so the
  // count reads as the author's prose.
  const countedBody = $derived(
    body
      .split('\n')
      .filter((line) => directiveLineKind(line) === null && !/^\s*\|/.test(line))
      .map(proseOnly)
      .join('\n'),
  );
  const wordCount = $derived(countedBody.trim() ? countedBody.trim().split(/\s+/).length : 0);
  const wordLabel = $derived(wordCount === 1 ? '1 word' : `${wordCount} words`);

  // The editor's settled spelling and style counts, as its debounced report lands; the footer
  // shows them as the issue count. Starts at zero before the first report.
  let diagnosticsCounts = $state<DiagnosticCounts>({ spelling: 0, style: 0 });

  // The picker's library, the committed projection merged with this session's uploaded records,
  // keyed by content hash. An uploaded record overrides a committed entry on a hash match (the same
  // hash is the same bytes, so the override is harmless). This is what the editor decorates with, so
  // a just-uploaded image carries its source chip before the next save commits it.
  const mediaLibrary = $derived({
    ...data.mediaLibrary,
    ...Object.fromEntries(uploadedRecords.map((r) => [r.hash, mediaLibraryEntry(r)])),
  });

  // The published fragment titles the editor's include: source decoration resolves a chip's label
  // against, projected from the same fragmentTargets the picker lists (id -> title). Empty when
  // nothing here can include a fragment (fragmentTargets is null), the same as an empty library.
  const fragmentTitles = $derived(
    Object.fromEntries((data.fragmentTargets ?? []).map((f) => [f.id, f.title])),
  );

  // The [[ autocomplete source over the same link targets, handed to the editor's generic seam.
  const completionSources = $derived([cairnLinkCompletionSource(data.linkTargets)]);

  // The editor card's keyboard shortcuts. Bound to the card so they fire wherever focus sits in the
  // strip or the surface, without claiming the keys page-wide. The listener attaches
  // programmatically: it is event delegation, not an interaction affordance, which Svelte's a11y
  // rule cannot tell apart on a declarative handler.
  let editorCard = $state<HTMLDivElement | null>(null);
  $effect(() => {
    const card = editorCard;
    if (!card) return;
    card.addEventListener('keydown', onEditorKeydown);
    return () => card.removeEventListener('keydown', onEditorKeydown);
  });
  function onEditorKeydown(e: KeyboardEvent) {
    if (!(e.ctrlKey || e.metaKey)) return;
    const key = e.key.toLowerCase();
    // The shifted-digit list trio (Ctrl+Shift+9/8/7) arrives as '('/'*'/'&' for e.key on US
    // layouts, so the digit identity comes from e.code; the heading pair rides Ctrl+Alt+2/3.
    const fmt = formatForKeydown(e);
    if (fmt) {
      e.preventDefault();
      e.stopPropagation();
      format(fmt);
    } else if (key === 'b') {
      e.preventDefault();
      e.stopPropagation();
      format('bold');
    } else if (key === 'i') {
      e.preventDefault();
      e.stopPropagation();
      format('italic');
    } else if (key === 'k') {
      e.preventDefault();
      e.stopPropagation();
      webLinkDialog?.open();
    }
  }
  // Maps the format-key chords to their FormatKind. Inline code is the plain Ctrl+E; quote and the
  // two lists are Ctrl+Shift with the digit read from e.code (the shifted key glyph is layout
  // dependent); the headings are the Ctrl+Alt+2/3 Google Docs idiom.
  function formatForKeydown(e: KeyboardEvent): FormatKind | null {
    if (e.altKey) {
      if (e.key === '2') return 'h2';
      if (e.key === '3') return 'h3';
      return null;
    }
    if (e.shiftKey) {
      if (e.code === 'Digit9') return 'quote';
      if (e.code === 'Digit8') return 'ul';
      if (e.code === 'Digit7') return 'ol';
      return null;
    }
    if (e.key.toLowerCase() === 'e') return 'code';
    return null;
  }

  // The sidebar's grouping. The title field hoists above the editor card as the document title,
  // and a boolean named draft becomes the Visibility group's Hidden toggle (both production
  // adapters use that name); everything else is a Details field.
  const titleField = $derived(data.fields.find((f) => f.name === 'title'));
  // The hoisted title input takes the same length bounds FieldInput renders: `length` sets both,
  // otherwise `min` and `max`. Only the text and textarea kinds declare them.
  const titleBounds = $derived(
    titleField?.type === 'text' || titleField?.type === 'textarea' ? titleField : undefined,
  );
  const draftField = $derived(data.fields.find((f) => f.type === 'boolean' && f.name === 'draft'));
  const detailFields = $derived(data.fields.filter((f) => f !== titleField && f !== draftField));
</script>

<!-- The desk controls live in the one header band: CairnAdminShell renders this snippet through the
     topbar context portal (EditDesk.svelte holds the markup). -->
{#snippet desk()}
  <EditDesk
    {data}
    {submit}
    tidy={tidyController}
    {narrow}
    {detailsOpen}
    ontoggledetails={toggleDetails}
    {themeToggleFold}
    {currentTheme}
    ondiscard={(origin) => discardDialog?.open(origin)}
    ondelete={(origin) => deleteDialog?.open(origin)}
    bind:detailsTrigger
    bind:publishButton
  />
{/snippet}

<!-- The below-sm fixed bottom action bar must stay above an open on-screen
     keyboard, and the admin owns this route's <svelte:head> even though the surrounding app shell
     is a consumer's SvelteKit layout. `interactive-widget=resizes-content` (the CSS Viewport
     spec's viewport-meta descriptor, shipped in Chromium since ~M108) tells the browser to shrink
     the LAYOUT viewport itself when the keyboard opens, not only the visual one; without it a
     `position: fixed; bottom: 0` element's containing block never shrinks, so the bar sits under
     the keyboard rather than above it (the default, `resizes-visual`, only changes what
     `visualViewport`/`innerHeight` report, leaving fixed layout untouched). SvelteKit
     concatenates every ancestor's <svelte:head> into one document head in tree order, with the
     deepest component's tags landing last; every shipping browser resolves a duplicate
     `<meta name="viewport">` by taking the last one, so this tag wins over a consumer's root
     layout even though cairn does not own that layout. Limits: neither desktop nor iOS Safari
     implements `interactive-widget` as of this writing, so the fix is Chromium-only there; iOS
     Safari's keyboard-resize behavior varies by version and is not separately patched here (a
     `visualViewport` resize listener would cover it, at the cost of a listener running for the
     life of every edit session, judged not worth it for a chrome sliver). -->
<svelte:head>
  <meta name="viewport" content="width=device-width, initial-scale=1, interactive-widget=resizes-content" />
</svelte:head>

<!-- The live regions, the flash, the failure and refusal banners, and the advisory notices
     (EditNotices.svelte). -->
<EditNotices {data} {notices} {submit} />

<form
  method="POST"
  action={submit.saveFormAction}
  id="cairn-edit-form"
  bind:this={editForm}
  use:enhance={submit.onEditSubmit}
  oninput={submit.onFormInput}
  oninvalidcapture={submit.onFormInvalid}
>
  <CsrfField />

  <!-- The two hidden submitters that outlive zen, which unmounts the band and the bottom bar and
       so every visible Save and Publish. Save comes first, so Enter in a field still saves (the
       first form-owned submit button in tree order is the implicit default, and the band's own
       copy no longer exists under zen); Publish carries the publish formaction for the chord to
       submit through. Neither is reachable by keyboard or assistive technology. They are inputs,
       not buttons, so they stay out of the count of visible Save and Publish buttons. -->
  <input
    type="submit"
    value="Save"
    class="sr-only"
    tabindex="-1"
    aria-hidden="true"
    data-testid="cairn-zen-save"
    disabled={submit.saveBlocked}
  />
  <input
    bind:this={zenPublishButton}
    type="submit"
    value="Publish"
    formaction={submit.publishFormAction}
    class="sr-only"
    tabindex="-1"
    aria-hidden="true"
    data-testid="cairn-zen-publish"
    disabled={submit.busy}
    onclick={submit.onPublishClick}
  />

  <!-- In Write mode the card hugs the manuscript: the column caps near the 70ch measure and
       centers, so the card frame never spans emptiness on a wide window. Preview keeps the full
       column for its device frames. The cap follows the surface posture: prose hugs its 72ch
       measure (49rem covers it at the prose type step), markup puts the ceiling near 89ch of
       the base face for tables, attributed directives, and long URLs. The toggle lives in the
       card footer with the other writing preferences. -->
  <div class={preview.mode === 'preview' ? '' : `mx-auto w-full ${prefs.surface === 'prose' ? 'max-w-[49rem]' : 'max-w-[56rem]'}`}>
    <!-- The page's accessible name. The visible title is a borderless input, so a real heading
         lives here for assistive tech (the band no longer carries one). -->
    <h1 class="sr-only">{data.title}</h1>
    {#if titleField && !prefs.zen}
      <!-- The hoisted document title: large, borderless, in the display face, so the manuscript
           reads as the protagonist. It submits as name="title", the same field as before. The
           admin sheet gives it the editor's quiet focus hairline (see .cairn-doc-title there).
           In markup posture the surface fills the card, so shared inline padding is the whole
           alignment; in prose posture the manuscript centers on its measure, so the wrapper
           mirrors that geometry (the editor face at the prose size, the measure, auto margins).
           Under focus mode the title eases back with the rest of the context unless it holds
           focus itself. -->
      <!-- cairn-audit-disable-next-line type-scale -- the editor's prose canvas wrapper, in the editor mono face, not an admin heading; its 18px happens to equal type-heading's size, but adopting the role here would silently retag the editor's body text as a heading and change its line spacing to 28px. -->
      <!-- Chrome fade, the carve-out band: the title leaves but stays nearby, ready to reappear, so
           it fades at quick on the admin root's default standard curve rather than the exit
           curve's one-band reduction the offset itself takes. cairn-chrome-fade's rule
           (cairn-admin.css) keys the transition and its @starting-style entrance under the
           drawer content's data-cairn-zen-used marker, so the fade plays only on the return from
           zen, never on the first paint that mounts this title with nothing to return from. The
           departure is instant, since the title leaves the DOM outright. -->
      <div class={prefs.surface === 'prose' ? 'cairn-chrome-fade mb-4 mx-auto w-full max-w-[72ch] px-5 text-[1.125rem] font-[family-name:var(--font-editor,ui-monospace,monospace)]' : 'cairn-chrome-fade mb-4 w-full px-5'}>
        <!-- cairn-audit-disable-next-line type-scale -- the editor canvas sets its type scale for the document title, deliberately larger than the admin chrome's type-heading. -->
        <input
          class="cairn-doc-title validator w-full border-0 bg-transparent text-[1.875rem]/[2.25rem] font-bold font-[family-name:var(--font-display)] placeholder:text-muted aria-invalid:outline-1 aria-invalid:-outline-offset-1 aria-invalid:outline-error user-invalid:outline-1 user-invalid:-outline-offset-1 user-invalid:outline-error {prefs.focusMode ? 'cairn-doc-title-dim' : ''}"
          name="title"
          value={String(frontmatter.title ?? '')}
          placeholder={titleField.label}
          aria-label={titleField.label}
          required={titleField.required}
          {@attach titleBounds && checkLength(titleBounds, titleBounds.label, String(frontmatter.title ?? ''))}
        />
      </div>
    {/if}
    <!-- The editor card: the toolbar strip and the editing surface share one frame, so the editor
         reads as a single object. The card carries the formatting shortcuts for everything in it. -->
    <div
      bind:this={editorCard}
      class="card-shell overflow-hidden card-shadow"
      class:cairn-editor-zen={prefs.zen}
      role="group"
      aria-label="Editor"
    >
      {#if !prefs.zen}
      <!-- The toolbar and its insert and below-sm More controls (EditInsertControls.svelte). The
           dialogs its triggers open hold their <form> elements, so they mount outside the edit
           form at the bottom of this component. -->
      <EditInsertControls
        {format}
        {preview}
        {prefs}
        {spellcheck}
        {offersSpellcheckToggle}
        {setZen}
        {wordLabel}
        {insertDisabled}
        {hasComponents}
        {fragmentPickerAvailable}
        tidyEnabled={data.tidy.enabled}
        {blockEdit}
        tidy={tidyController}
        figure={figureEditor}
        oninsertblock={() => insertDialog?.open()}
        onweblink={() => webLinkDialog?.open()}
        onlinkpage={() => linkPicker?.open()}
        onfragment={() => fragmentPicker?.open()}
        onimage={() => mediaPopover?.open('chooser')}
        onfigure={openFigure}
        onhelp={() => helpDialog?.open()}
      />
      {/if}
      <!-- The Write pane stays mounted while Preview shows, so CodeMirror keeps its caret, scroll
           position, and undo history across the tab switch. The surface takes the read-only posture
           of an open tidy review while a save or publish is in flight too: a success reloads the
           document from what was sent, so a keystroke typed meanwhile would be dropped. -->
      <div id="cairn-pane-write" role="tabpanel" aria-labelledby="cairn-tab-write" class:hidden={preview.mode === 'preview'}>
        <MarkdownEditor
          bind:value={body}
          name="body"
          surface={prefs.surface}
          registerEditor={bindEditorGrant()}
          onBlockAtCaret={(info) => (blockEdit.caretComponent = info)}
          onMediaImageAtCaret={(info) => (blockEdit.mediaAtCaret = info)}
          tidyMode={tidyController.tidyMode || submit.busy}
          onImageIngest={(file) => mediaPopover?.open('capture', file)}
          onDiagnosticsCounts={(counts) => (diagnosticsCounts = counts)}
          {completionSources}
          {mediaLibrary}
          {fragmentTitles}
          focusMode={prefs.focusMode}
          typewriter={prefs.typewriter}
          {spellcheck}
          siteDictionary={data.siteDictionary}
          pendingAdditions={dictionary.pending}
          foldOnMount
          {registry}
        />
        <!-- The accumulated uploaded records ride the save form alongside the body. The save action
             reads `media` and merges these records into media.json (publish submits the same form). -->
        <input type="hidden" name="media" value={JSON.stringify(uploadedRecords)} />
      </div>
      {#if preview.mode === 'preview'}
        <!-- The preview ground: recessed under the floating frame card so the page reads as a
             sheet on the desk. tabindex 0 only while a message shows in place of the iframe;
             with the iframe up the frame itself is the pane's focusable content (the tabpanel
             pattern's completeness requirement). -->
        <div
          id="cairn-pane-preview"
          role="tabpanel"
          aria-labelledby="cairn-tab-preview"
          tabindex={preview.previewHtml && !preview.previewFailed ? undefined : 0}
          class="bg-base-200 px-4 py-6 lg:px-8"
        >
          <!-- The frame column: centered, sized by the picked device (capped at the pane). The
               width snaps to each new device size rather than easing, since width is a layout
               property the admin's motion language does not transition. -->
          <div
            class="cairn-preview-frame mx-auto max-w-full"
            style:width={preview.activeDevice.width === null ? '100%' : `${preview.activeDevice.width}px`}
          >
            {#if preview.activeDevice.width !== null}
              <p class="mb-2 text-right type-label font-semibold uppercase tracking-[0.08em] text-muted">
                {deviceLabel(preview.activeDevice)}
              </p>
            {/if}
            {#if !data.preview}
              <p class="mb-2 type-meta text-muted">
                Preview shows unstyled markup until the adapter's preview option names the site's stylesheets.
              </p>
            {/if}
            <div class="card-shell overflow-hidden card-shadow">
              {#if preview.previewFailed}
                <p class="flex h-[70vh] items-center justify-center p-4 text-center type-body text-muted">The preview could not render this content.</p>
              {:else if !preview.previewHtml}
                <p class="flex h-[70vh] items-center justify-center p-4 text-center type-body text-muted">Nothing to preview yet.</p>
              {:else}
                <!-- The site's render pipeline already sanitized the html (the floor strips
                     scripts and handlers); the empty sandbox is belt and braces on top. The
                     frame document's base tag targets every link at a new tab, which the
                     sandbox (no allow-popups) blocks, so a proofing click never navigates the
                     admin or the frame itself. tabindex 0 keeps the scrollable preview
                     keyboard-reachable (an iframe is not a sequential tab stop by itself); on
                     a link-heavy page that one inert Tab stop is a deliberate tradeoff. The
                     a11y rule reads any tabindex on a non-interactive element as a smell, but
                     a scrollable region is the recognized exception. -->
                <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
                <iframe sandbox="" tabindex="0" title="Page preview" srcdoc={preview.previewDoc} class="block h-[70vh] w-full"></iframe>
              {/if}
            </div>
          </div>
        </div>
      {/if}
      <!-- The card footer, part of the same instrument frame. It stays up in Preview too, so the
           frame never jumps between tabs and the count keeps reading while proofing. The strip
           carries the writing environment (the count, the persisted writing modes) while the top
           toolbar acts on the text; the toggles live here visible rather than buried in an
           overflow menu. Markdown help lives in the toolbar's persistent "?" control now,
           not here: a second copy in the footer would just be a width-dependent
           duplicate of an affordance that already reaches every width from one place. sm and up
           only: below sm this composition drops the strip outright (its toolbar row already
           scrolls, so wrapping it further was the wrong fix) and moves every one of its remaining
           controls, word count included, into the toolbar's More popover (the moreExtra items in
           EditInsertControls.svelte), so nothing here is lost, only relocated. Gated on the live
           `narrow` match rather than a CSS hidden/sm:flex toggle: a plain-text query (getByText)
           does not consult computed visibility, so a CSS-hidden word count here would read as a
           second, ambiguous copy of the popover's moreExtra line even while this strip sits
           display:none (the same reasoning EditorToolbar's moreExtra mount-gate documents for the
           More popover). -->
      {#if !prefs.zen && !narrow}
        <EditFooter
          {wordLabel}
          {diagnosticsCounts}
          {prefs}
          {spellcheck}
          {offersSpellcheckToggle}
          {setZen}
        />
      {/if}
    </div>
  </div>

  <!-- The details slide-over, a fixed panel below the band (EditDetails.svelte). It stays
       physically inside the edit form so its uncontrolled fields submit. -->
  <EditDetails
    bind:this={details}
    data={{ ...data, frontmatter }}
    open={detailsOpen}
    fields={detailFields}
    hasDraft={!!draftField}
    {mediaLibrary}
    {icons}
    {csrf}
    markFieldsDirty={submit.markFieldsDirty}
    onuploaded={(record) => (uploadedRecords = [...uploadedRecords, record])}
    onheroneedsalt={(name, n) => (heroNeedsAlt = { ...heroNeedsAlt, [name]: n })}
    onrename={() => renameDialog?.open()}
    onclose={closeDetails}
  />
</form>

<!-- The below-sm bottom action bar and the floating zen chip; see EditActionBar.svelte. -->
<EditActionBar {submit} {narrow} zen={prefs.zen} onexitzen={() => setZen(false)} bind:publishButton />

<!-- The toolbar's insert dialogs, mounted headless outside the edit form: each holds its
     <form>, and a form nested in a form is invalid HTML the parser repairs by dropping the outer
     tag, which breaks the SSR'd document and hydration. EditInsertControls' triggers drive them
     through their exported open(). -->
<ComponentInsertDialog
  bind:this={insertDialog}
  {registry}
  {insert}
  update={(range, md) => replaceRange(range.from, range.to, md)}
  {icons}
  {render}
  preview={data.preview}
/>
<WebLinkDialog bind:this={webLinkDialog} insert={insertLink} selection={getSelection} />
<LinkPicker bind:this={linkPicker} linkTargets={data.linkTargets} insert={insertLink} />
<FragmentPicker
  bind:this={fragmentPicker}
  fragmentTargets={fragmentPickerAvailable ? data.fragmentTargets : null}
  {insert}
/>

<!-- The media insert popover, mounted headless: the toolbar control, a paste, or a drop drives it
     through its exported open(). On a successful upload it hands the server-owned record up; the
     record joins uploadedRecords (the hidden save field) and the merged library (the source chip). -->
<MediaInsertPopover
  bind:this={mediaPopover}
  conceptId={data.conceptId}
  id={data.id}
  library={mediaLibrary}
  editor={editorApi}
  onuploaded={(record) => (uploadedRecords = [...uploadedRecords, record])}
/>

<!-- The figure control's host dialog, mounted headless outside the edit form (the control holds its
     <form>). The toolbar Figure control opens it through openFigure(), pre-filled from the caret
     snapshot. The control is keyed on figureEditor.figurePrefill so it remounts fresh per open,
     seeding its fields from the new caption/role. The native dialog element gives the focus trap and Escape
     for free, and the close event (the X, the backdrop, Escape, and the apply path all fire it) clears
     the snapshot so the host state matches the closed dialog. -->
<AdminDialog
  aria-labelledby="cairn-figure-dialog-title"
  backdrop
  bind:this={figureDialog}
  onclose={() => figureEditor.closePrefill()}
>
  <div class="modal-box max-w-sm">
    <div class="mb-3 flex items-center justify-between">
      <h2 id="cairn-figure-dialog-title" class="flex items-center gap-2 type-heading font-bold font-[family-name:var(--font-display)]">
        <ImageIcon class="size-4 text-[var(--color-accent)]" aria-hidden="true" />
        {figureEditor.figurePrefill?.mode === 'edit' ? 'Edit figure' : 'Wrap in a figure'}
      </h2>
      <button type="button" class="btn btn-ghost btn-sm" aria-label="Close" onclick={() => figureDialog?.close()}>✕</button>
    </div>
    {#if figureEditor.figurePrefill}
      {#key figureEditor.figurePrefill}
        <MediaFigureControl
          caption={figureEditor.figurePrefill.caption}
          role={figureEditor.figurePrefill.role}
          mode={figureEditor.figurePrefill.mode}
          decorative={figureEditor.figurePrefill.decorative}
          onapply={applyFigure}
          onunwrap={unwrapFigureAction}
        />
      {/key}
    {/if}
  </div>
</AdminDialog>

<!-- The lifecycle dialogs, mounted headless: the header's overflow menu drives them through their
     exported open(). Their POST forms call submit.markLeaving so the leave guard stands down. -->
<RenameDialog
  bind:this={renameDialog}
  conceptId={data.conceptId}
  id={data.id}
  singular={data.singular}
  slug={data.slug}
  address={data.address}
  routable={data.routable}
  onsubmitting={submit.markLeaving}
/>
<MarkdownHelpDialog bind:this={helpDialog} />
<ShortcutsDialog bind:this={shortcutsDialog} />

<!-- The tidy review surface. Mounted only while a review is open, keyed by the validated
     change set so a fresh review remounts. It drives the in-buffer decorations and the batched apply
     through tidyController.tidyApi; the host clears tidy mode on close. -->
{#if tidyController.tidyReview && tidyController.tidyApi}
  <TidyReview
    changes={tidyController.tidyReview.changes}
    original={tidyController.tidyReview.original}
    conventions={data.tidy.conventions}
    model={tidyController.tidyReview.model}
    title={data.title}
    api={tidyController.tidyApi}
    onclose={tidyController.closeTidyReview}
    onshow={(from, to) => selectRange(from, to)}
  />
{/if}

<!-- The tidy working state: a cancelable dialog wired to the real abort (an AbortController
     plus the bounded client timeout). Shown while the model call is in flight. -->
{#if tidyController.tidyBusy}
  <AdminDialog
    aria-labelledby="cairn-tidy-working-title"
    data-testid="tidy-working"
    bind:this={tidyWorkingDialog}
    onclose={tidyController.cancelTidy}
  >
    <div class="modal-box flex flex-col items-center gap-3 text-center">
      <span class="loading loading-spinner loading-lg text-primary" aria-hidden="true"></span>
      <h2 id="cairn-tidy-working-title" class="type-heading font-bold font-[family-name:var(--font-display)]">Tidying your text</h2>
      <p class="max-w-prose type-body text-muted">
        Claude is reading your draft for a light copy-edit. You will review each change before it is applied.
      </p>
      <button type="button" class="btn btn-sm" onclick={() => tidyWorkingDialog?.close()}>Cancel</button>
    </div>
  </AdminDialog>
{/if}

<!-- The no-op confirmation: tidy found nothing to fix. Quiet, never an empty review. -->
{#if tidyController.tidyNoop}
  <AdminDialog
    aria-labelledby="cairn-tidy-noop-title"
    data-testid="tidy-noop"
    bind:this={tidyNoopDialog}
    onclose={() => tidyController.dismissNoop()}
  >
    <div class="modal-box flex flex-col items-center gap-3 text-center">
      <h2 id="cairn-tidy-noop-title" class="type-heading font-bold font-[family-name:var(--font-display)]">Nothing to fix</h2>
      <p class="max-w-prose type-body text-muted">Tidy read your text and found nothing to change.</p>
      <button type="button" class="btn btn-sm btn-primary" onclick={() => tidyNoopDialog?.close()}>Close</button>
    </div>
  </AdminDialog>
{/if}

<!-- A refused, failed, or rejected tidy: the honest message; the document is unchanged. -->
{#if tidyController.tidyMessage}
  <AdminDialog
    aria-labelledby="cairn-tidy-message-title"
    data-testid="tidy-message"
    bind:this={tidyMessageDialog}
    onclose={() => tidyController.dismissMessage()}
  >
    <div class="modal-box flex flex-col gap-3">
      <h2 id="cairn-tidy-message-title" class="type-heading font-bold font-[family-name:var(--font-display)]">Tidy could not run</h2>
      <p class="type-body text-muted">{tidyController.tidyMessage}</p>
      <div class="flex justify-end">
        <button type="button" class="btn btn-sm btn-primary" onclick={() => tidyMessageDialog?.close()}>Close</button>
      </div>
    </div>
  </AdminDialog>
{/if}
<DeleteDialog
  bind:this={deleteDialog}
  conceptId={data.conceptId}
  id={data.id}
  singular={data.singular}
  inboundLinks={data.inboundLinks}
  inboundKind={data.conceptId === FRAGMENTS_CONCEPT_ID ? 'include' : 'link'}
  pending={data.pending}
  onsubmitting={submit.markLeaving}
/>

{#if data.pending}
  <AdminDialog aria-labelledby="cairn-discard-dialog-title" backdrop bind:this={discardDialog}>
    <div class="modal-box">
      <div class="mb-3 flex items-center justify-between">
        <h2 id="cairn-discard-dialog-title" class="type-heading font-bold font-[family-name:var(--font-display)]">Discard the unpublished changes?</h2>
        <button type="button" class="btn btn-ghost btn-sm" aria-label="Close" onclick={() => discardDialog?.close()}>✕</button>
      </div>
      {#if data.published}
        <p class="mb-3 type-body">This restores the live version. The changes cannot be recovered.</p>
      {:else}
        <p class="mb-3 type-body">This entry has never been published, so discarding deletes it. Nothing can be recovered.</p>
      {/if}
      <form method="POST" action="?/discard" class="flex justify-end gap-2" onsubmit={() => {
        submit.markDiscarding();
      }}>
        <CsrfField />
        <button type="button" class="btn btn-sm" onclick={() => discardDialog?.close()}>Cancel</button>
        <button type="submit" class="btn btn-sm btn-error" disabled={submit.discarding}>
          {#if submit.discarding}<span class="loading loading-spinner loading-xs" aria-hidden="true"></span> Discarding…{:else}Discard{/if}
        </button>
      </form>
    </div>
  </AdminDialog>
{/if}

<style>
  /* Naming hooks with no visual role of their own: each element's real styling rides on the
     Tailwind utilities already in its class attribute. Each rule carries only an inert custom
     property, never read anywhere, since an empty ruleset both fails svelte-check's lint and
     (were it `all: revert` instead) would sit unlayered and outrank the sibling Tailwind
     utilities the cascade layers otherwise protect. This is a co-located, self-documenting
     declaration of the class name, replacing a JSON allowlist entry a rename would silently
     orphan. */
  .cairn-preview-frame {
    --cairn-naming-hook: true;
  }

  /* The zen-mode toggle's naming hook; it also happens to be the unrelated localStorage
     preference key of the same name (coincidence, not a dependency). */
  .cairn-editor-zen {
    --cairn-naming-hook: true;
  }
</style>
