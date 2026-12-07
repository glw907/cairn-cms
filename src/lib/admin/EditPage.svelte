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
  import BlocksIcon from '@lucide/svelte/icons/blocks';
  import SquarePenIcon from '@lucide/svelte/icons/square-pen';
  import LinkIcon from '@lucide/svelte/icons/link';
  import FileSymlinkIcon from '@lucide/svelte/icons/file-symlink';
  import PuzzleIcon from '@lucide/svelte/icons/puzzle';
  import ImageIcon from '@lucide/svelte/icons/image';
  import { Tooltip } from '../admin-toolkit/index.js';
  import { useTopbar } from './topbar-context.js';
  import { resolveDialogOrigin, refocusDialogOrigin } from './dialog-origin.js';
  import CsrfField from './CsrfField.svelte';
  import MarkdownEditor, { type EditorApi } from './MarkdownEditor.svelte';
  import EditorToolbar from './EditorToolbar.svelte';
  import ComponentInsertDialog, { insertableDefs } from './ComponentInsertDialog.svelte';
  import LinkPicker from './LinkPicker.svelte';
  import FragmentPicker from './FragmentPicker.svelte';
  import WebLinkDialog from './WebLinkDialog.svelte';
  import MediaInsertPopover from './MediaInsertPopover.svelte';
  import DetailsPanel from './DetailsPanel.svelte';
  import MediaFigureControl from './MediaFigureControl.svelte';
  import DeleteDialog from './DeleteDialog.svelte';
  import RenameDialog from './RenameDialog.svelte';
  import MarkdownHelpDialog from './MarkdownHelpDialog.svelte';
  import ShortcutsDialog from './ShortcutsDialog.svelte';
  import TidyReview from './TidyReview.svelte';
  import SparklesIcon from '@lucide/svelte/icons/sparkles';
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
  import { createEditNotices, type RenderNotice } from './edit-notices.svelte.js';
  import { createEditSubmit, ERROR_BANNER_ID } from './edit-submit.svelte.js';
  import ShareLinkPanel from './ShareLinkPanel.svelte';
  import EditDesk from './EditDesk.svelte';
  import EditFooter from './EditFooter.svelte';
  import EditActionBar from './EditActionBar.svelte';
  import { warnLength } from './FieldInput.svelte';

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
        editForm?.requestSubmit(publishButton);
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
  // The discard confirm, on the DeleteDialog pattern: a native <dialog> holding the POST form.
  let discardDialog = $state<HTMLDialogElement | null>(null);
  // Where focus returns when the Discard window closes; plain, since nothing renders from it.
  let discardOrigin: HTMLElement | null = null;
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

  // The three tidy status dialogs (working, no-op, message). Each is promoted to the top layer with
  // showModal() the way TidyReview does, so the focus trap, Escape, and inert background come from the
  // platform. The $effect below opens each when its flag flips and closes it when the flag clears; the
  // {#if} mounts the element, so the ref is set before the effect reads it. The dialog refs stay here
  // (a `.svelte.ts` module has no template to bind:this into); tidyController owns only the flags.
  let tidyWorkingDialog = $state<HTMLDialogElement | null>(null);
  let tidyNoopDialog = $state<HTMLDialogElement | null>(null);
  let tidyMessageDialog = $state<HTMLDialogElement | null>(null);
  $effect(() => {
    if (tidyController.tidyBusy) tidyWorkingDialog?.showModal();
  });
  $effect(() => {
    if (tidyController.tidyNoop) tidyNoopDialog?.showModal();
  });
  $effect(() => {
    if (tidyController.tidyMessage) tidyMessageDialog?.showModal();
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
  // exposed as focusHeroAlt); this holds only their reported needs-alt signals, keyed by field
  // name. A hero is a frontmatter value with no body offset, so its needs-alt signal comes from
  // the field rather than the body scanner. The notices module reads only the names the concept's
  // image fields declare.
  let heroNeedsAlt = $state<Record<string, boolean>>({});
  // DetailsPanel.svelte's focusHeroAlt/registerHeroField pair, bound below.
  let detailsPanel = $state<DetailsPanel | null>(null);

  // The server-owned records from each successful upload this session. They ride the save form as
  // the hidden `media` field, so the save action merges them into media.json.
  let uploadedRecords = $state<MediaEntry[]>([]);
  // A headless dialog instance, typed structurally over its exported open() (the linkPicker idiom).
  type DialogHandle = { open: () => void };
  // The toolbar's insert dialogs. Each holds its <form>, so they mount outside the edit form
  // (a form nested in a form is invalid HTML the parser repairs by dropping the outer tag, which
  // breaks SSR and hydration); the toolbar snippet renders plain triggers that open them here.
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
  // The figure control's host <dialog>, opened by the toolbar control. Mounted outside the edit form
  // (a form nested in a form is invalid HTML), the Edit-block dialog pattern. Kept here, not in
  // figure-editor.svelte.ts: a `.svelte.ts` module has no template to bind:this a native ref into.
  let figureDialog = $state<HTMLDialogElement | null>(null);
  // The Figure control's availability, label, and open-dialog prefill, which carries the decorative
  // read (out of this shell, figure-editor.svelte.ts). Writes reach the buffer through
  // editor?.replaceRange/selectRange only; the module never touches figureDialog, so the shell
  // wrappers below still own showModal()/close() around it.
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
    if (figureEditor.figurePrefill) figureDialog?.showModal();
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

  // The details slide-over. The aside below carries the frontmatter groups; it stays physically
  // inside the edit form (so the uncontrolled fields submit) but presents as a fixed panel under
  // the band, hidden when closed so it leaves the a11y tree and the tab order while its
  // display:none fields still post. Focus moves into the panel on open and returns to the trigger
  // on close, the region-with-focus-management pattern (the a11y reviewer adjudicates region vs
  // dialog at the pass gate).
  let detailsOpen = $state(false);
  let detailsTrigger = $state<HTMLButtonElement | null>(null);
  let detailsClose = $state<HTMLButtonElement | null>(null);
  function openDetails() {
    // flushSync removes the panel's `hidden` attribute synchronously; a hidden element cannot
    // take focus, so the close button must be visible before we move focus to it.
    flushSync(() => (detailsOpen = true));
    detailsClose?.focus();
  }
  // Open the panel synchronously, so a field inside it can take focus this tick.
  function revealDetails() {
    if (!detailsOpen) flushSync(() => (detailsOpen = true));
  }
  function closeDetails() {
    detailsOpen = false;
    detailsTrigger?.focus();
  }
  function toggleDetails() {
    if (detailsOpen) closeDetails();
    else openDetails();
  }

  // The notices, banners, and live-region messages (edit-notices.svelte.ts). The hero rows open
  // the details panel before focusing an alt input, which a hidden panel cannot take.
  const notices = createEditNotices({
    getData: () => data,
    getForm: () => form,
    getBody: () => body,
    setBody: (next) => (body = next),
    getFailedInPlace: () => submit.failedInPlace,
    getFailureNotice: () => submit.failureNotice,
    getHeroNeedsAlt: () => heroNeedsAlt,
    // A prerendered route cannot depend on a query string, so SvelteKit throws on this read while
    // building. A real SSR request still reads the flags.
    getRedirectFlag: (key) => (building ? null : page.url.searchParams.get(key)),
    selectRange,
    revealDetails,
    focusHeroAlt: (name) => detailsPanel?.focusHeroAlt(name),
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

  // The eyebrow legend each sidebar group opens with, one class string for all three.
  const eyebrowClass =
    'mb-2 type-label font-semibold uppercase tracking-[0.08em] text-muted';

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
    ondiscard={(origin) => {
      discardOrigin = resolveDialogOrigin(origin);
      discardDialog?.showModal();
    }}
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

<div class="sr-only" aria-live="polite">{notices.politeMessage}</div>
<div class="sr-only" aria-live="assertive">{notices.assertiveAnnouncement}</div>

<!-- The feedback strip slides in directly under the one header band: @starting-style drives the
     entry, so the motion is pure CSS and the admin sheet's prefers-reduced-motion rule squashes it. -->
{#if notices.flash}
  <div class="cairn-feedback alert alert-success mb-4 type-body transition-[opacity,translate] duration-(--cairn-dur-base) starting:-translate-y-2 starting:opacity-0">
    {notices.flash}
  </div>
{/if}
<!-- The site's publish-actions next-step links (`publishActions` on `createCairnAdmin`):
     quiet links beside the publish-success strip, never their alert. They render only alongside
     the published flash, so a mid-edit reload of a previously published entry never shows a stale set. -->
{#if !submit.failedInPlace && data.flash === 'published' && data.publishActions.length}
  <div class="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1 type-body">
    {#each data.publishActions as action (action.label)}
      <a class="link link-primary" href={action.href}>{action.label}</a>
    {/each}
  </div>
{/if}
<!-- The editor's failure notice describes the latest attempt, so while it shows, the earlier
     attempt's server message and broken-link list stand down rather than read as current. -->
{#if submit.failureNotice}
  <div class="alert alert-warning mb-4 type-body">
    <span>{submit.failureNotice}</span>
    {#if submit.signInHref}
      <a class="link" href={submit.signInHref} target="_blank" rel="noopener">Sign in</a>
    {/if}
  </div>
{:else if notices.formError}
  <div id={ERROR_BANNER_ID} tabindex="-1" class="alert alert-error mb-4 type-body">{notices.formError}</div>
{/if}
{#if notices.deleteRefusedLinks.length}
  <div class="alert alert-error mb-4 flex-col items-start type-body">
    <p class="font-medium">This {data.singular.toLowerCase()} could not be deleted.</p>
    {#if notices.deleteRefusedByInclusion}
      <p>{notices.deleteRefusedLinks.length} {notices.deleteRefusedLinks.length === 1 ? 'entry includes' : 'entries include'} it. Remove the include first, then delete again.</p>
    {:else}
      <p>{notices.deleteRefusedLinks.length} {notices.deleteRefusedLinks.length === 1 ? 'entry' : 'entries'} now link to it. Remove or repoint the {notices.deleteRefusedLinks.length === 1 ? 'link' : 'links'} listed below, then delete again.</p>
    {/if}
    <ul class="mt-1 w-full">
      {#each notices.deleteRefusedLinks as link (link.concept + '/' + link.id)}
        <li>
          <a class="link" href={`/admin/${link.concept}/${link.id}`}>{link.title}</a>
        </li>
      {/each}
    </ul>
  </div>
{/if}
{#if notices.visibleBrokenLinks.length && !submit.failureNotice}
  <div class="alert alert-error mb-4 flex-col items-start type-body">
    <p>This entry links to {notices.visibleBrokenLinks.length === 1 ? 'an entry' : 'entries'} that {notices.visibleBrokenLinks.length === 1 ? "doesn't" : "don't"} exist. Remove the broken {notices.visibleBrokenLinks.length === 1 ? 'link' : 'links'} and save again.</p>
    <ul role="list" class="mt-1 w-full">
      {#each notices.visibleBrokenLinks as href (href)}
        <li class="flex items-center justify-between gap-2" role="listitem">
          <code class="type-meta">{href}</code>
          <button type="button" class="btn btn-xs" onclick={() => notices.removeBrokenLink(href)}>Remove link</button>
        </li>
      {/each}
    </ul>
  </div>
{/if}
<!-- The shared advisory notices: one live-region surface for every non-blocking editor warning. It
     carries the server's address-collision advisory and the client-derived needs-alt notice through
     one snippet. Each renders as one alert-warning row: the caution glyph, the message, an optional
     detail sentence, and a list of action rows. Each is a warning, never a block: the author can act
     on it or save without it. The leading glyph carries the state alongside the message, so the
     caution reads without relying on hue. A row with an href is a server advisory's link; a row with
     onAct is the needs-alt jump that runs an editor callback (selecting the image source, or focusing
     a hero alt input). -->
<!-- Keyed by index, not by notice.kind: the kind is a free string with no uniqueness constraint, so
     two notices of one kind would otherwise throw each_key_duplicate. The list is append-only and
     never reordered, so the index is a stable key here. -->
{#snippet advisoryNotices(notices: RenderNotice[])}
  {#each notices as notice, i (i)}
    <div class="alert alert-warning mb-4 flex-col items-start type-body">
      <p class="flex items-center gap-2 font-medium">
        <svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.75" d="M12 9v4m0 4h.01M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
        </svg>
        <span>{notice.message}</span>
      </p>
      {#if notice.detail}
        <p>{notice.detail}</p>
      {/if}
      {#if notice.rows.length}
        <ul role="list" class="mt-1 w-full">
          {#each notice.rows as row, i (i)}
            <li class="flex items-center justify-between gap-2" role="listitem">
              {#if row.rowLabel}
                <!-- A body needs-alt row labels with its source reference in a code span; a hero row
                     and any future labelled row use a plain label. -->
                {#if row.rowCode}
                  <code class="type-meta">{row.rowLabel}</code>
                {:else}
                  <span class="type-meta font-medium">{row.rowLabel}</span>
                {/if}
              {/if}
              {#if row.href}
                <a class="btn btn-xs" href={row.href}>{row.label}</a>
              {:else}
                <button type="button" class="btn btn-xs" onclick={row.onAct}>{row.label}</button>
              {/if}
            </li>
          {/each}
        </ul>
      {/if}
    </div>
  {/each}
{/snippet}

<!-- The toolbar's below-sm More popover items, shared so every fold-in control keeps
     one shape. moreCheck is the same active-state glyph ConceptList's check() draws; moreToggle
     renders one aria-pressed <li>, its `act` closure carrying both the state change and the passed
     closeMenu; moreDivider is the sm-hidden separator between clusters. -->
{#snippet moreCheck()}
  <svg xmlns="http://www.w3.org/2000/svg" class="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
{/snippet}
{#snippet moreDivider()}
  <li class="menu-divider sm:hidden my-1 h-px bg-[var(--cairn-card-border)]" role="separator" aria-hidden="true"></li>
{/snippet}
{#snippet moreToggle(label: string, active: boolean, act: () => void)}
  <li class="sm:hidden">
    <button type="button" aria-pressed={active} onclick={act}>
      {#if active}{@render moreCheck()}{/if}
      {label}
    </button>
  </li>
{/snippet}

<!-- The role="status" live region renders unconditionally (present and empty at load), so when the
     first notice appears it announces; a region conditionally mounted with its first content may not
     be observed by assistive tech (WCAG 4.1.3). The notices gate on their presence, so an empty
     region shows nothing. A plain wrapper (not display:contents) carries the role, since some
     assistive tech drops a role off a display:contents box. The fragment blast-radius line (ratified
     verdict 5) shares this region rather than getting a separate one: a plain muted line, not an
     alert-warning box, since it names a fact rather than a problem to fix. -->
<div role="status">
  {@render advisoryNotices(notices.renderNotices)}
  {#if notices.fragmentBlastRadiusLine}
    <p class="mb-4 type-body text-muted">{notices.fragmentBlastRadiusLine}</p>
  {/if}
</div>
{#if notices.draftWarning}
  <div class="alert alert-warning mb-4 type-body">
    Saved. {notices.draftBody}
  </div>
{/if}
{#if notices.referenceWarning}
  <div class="alert alert-warning mb-4 type-body">
    {notices.draftWarning ? notices.referenceBody : notices.referenceNotice}
  </div>
{/if}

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
          class="cairn-doc-title w-full border-0 bg-transparent text-[1.875rem]/[2.25rem] font-bold font-[family-name:var(--font-display)] placeholder:text-muted {prefs.focusMode ? 'cairn-doc-title-dim' : ''}"
          name="title"
          value={String(data.frontmatter.title ?? '')}
          placeholder={titleField.label}
          aria-label={titleField.label}
          required={titleField.required}
          oninput={titleBounds ? (e) => warnLength(e.currentTarget, titleBounds, titleBounds.label) : undefined}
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
      <EditorToolbar
        {format}
        mode={preview.mode}
        onMode={preview.setMode}
        device={preview.device}
        onDevice={preview.setDevice}
        onHelp={() => helpDialog?.open()}
      >
        {#snippet insertControls()}
          <!-- Plain triggers only: the dialogs they open hold their <form> elements, so the
               dialogs themselves mount outside the edit form at the bottom of this component.
               Icon buttons like the format strip beside them: the labels live in aria-label and
               a Tooltip, so the Insert group reads as part of one instrument strip. -->
          {#if hasComponents}
            <Tooltip text="Insert block">
              <button
                type="button"
                class="btn btn-sm btn-ghost btn-square"
                aria-haspopup="dialog"
                aria-label="Insert block"
                disabled={insertDisabled}
                onclick={() => insertDialog?.open()}
              >
                <BlocksIcon class="h-4 w-4" aria-hidden="true" />
              </button>
            </Tooltip>
            <!-- Edit block re-opens the component at the caret into the guided form. It is
                 unavailable while Preview shows (like the insert controls) and whenever the caret is
                 not on a safe, schema-bearing component; the tooltip names the reason in each state.
                 The unavailable state uses aria-disabled, not the native disabled attribute, so the
                 control stays focusable and its reason reaches assistive technology; editBlock()
                 early-returns so the dead click is inert. cairn-btn-guarded and cursor-not-allowed
                 give the dimmed look (the Figure control's pattern below), never .btn-disabled, which
                 sets pointer-events: none and would suppress the tooltip a mouse user reads for the
                 why. That reason text is the wrapping Tooltip's, never a native title attribute. -->
            <Tooltip text={blockEdit.editBlockReason}>
              <button
                type="button"
                class="btn btn-sm btn-ghost btn-square cairn-btn-guarded"
                class:cursor-not-allowed={blockEdit.editBlockUnavailable}
                aria-haspopup="dialog"
                aria-label="Edit block"
                aria-disabled={blockEdit.editBlockUnavailable}
                onclick={blockEdit.editBlock}
              >
                <SquarePenIcon class="h-4 w-4" aria-hidden="true" />
              </button>
            </Tooltip>
          {/if}
          <Tooltip text="Web link (Ctrl+K)">
            <button
              type="button"
              class="btn btn-sm btn-ghost btn-square"
              aria-haspopup="dialog"
              aria-label="Web link (Ctrl+K)"
              disabled={insertDisabled}
              onclick={() => webLinkDialog?.open()}
            >
              <LinkIcon class="h-4 w-4" aria-hidden="true" />
            </button>
          </Tooltip>
          <Tooltip text="Link to page">
            <button
              type="button"
              class="btn btn-sm btn-ghost btn-square"
              aria-haspopup="dialog"
              aria-label="Link to page"
              disabled={insertDisabled}
              onclick={() => linkPicker?.open()}
            >
              <FileSymlinkIcon class="h-4 w-4" aria-hidden="true" />
            </button>
          </Tooltip>
          {#if fragmentPickerAvailable}
            <Tooltip text="Include a fragment">
              <button
                type="button"
                class="btn btn-sm btn-ghost btn-square"
                aria-haspopup="dialog"
                aria-label="Include a fragment"
                disabled={insertDisabled}
                onclick={() => fragmentPicker?.open()}
              >
                <PuzzleIcon class="h-4 w-4" aria-hidden="true" />
              </button>
            </Tooltip>
          {/if}
          <Tooltip text="Insert image">
            <button
              type="button"
              class="btn btn-ghost btn-sm btn-square max-sm:min-h-11 max-sm:min-w-11"
              disabled={insertDisabled}
              aria-haspopup="dialog"
              aria-label="Insert image"
              onclick={() => mediaPopover?.open('chooser')}
            >
              <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.75" d="M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.75" d="M9 7a2 2 0 1 0 0 4 2 2 0 0 0 0-4z" />
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.75" d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
              </svg>
            </button>
          </Tooltip>
          {#if data.tidy.enabled}
            <!-- Tidy: the single desk entry point for the light copy-edit. A labelled
                 accent-quiet action (something you invoke, not a format you toggle). Disabled in
                 Preview, while a review is open, and while a request is in flight. -->
            <Tooltip text="Tidy: a light copy-edit you review before accepting">
              <button
                type="button"
                class="btn btn-sm btn-ghost gap-1.5"
                aria-label="Tidy"
                disabled={insertDisabled || tidyController.tidyBusy}
                onclick={tidyController.runTidy}
              >
                <SparklesIcon class="h-4 w-4" aria-hidden="true" />Tidy
              </button>
            </Tooltip>
          {/if}
          <!-- The Figure control: always rendered, enabled only when the caret sits on a media image
               (and the Write surface is up). It never mounts or unmounts on caret movement; only its
               enabled state changes (the Edit-block pattern). The unavailable state uses aria-disabled,
               not the native disabled attribute, so the control stays focusable and its reason reaches
               assistive technology; openFigure() early-returns so the dead click is inert. The dimming
               rides daisyUI's [aria-disabled] treatment (icon color, plus the cairn-btn-guarded
               background raise in cairn-admin.css for this ghost variant), like Publish; no opacity
               utility rides on top, since a second dimming here is what read as a rendering gap
               (audit finding 7). cursor-not-allowed still names the non-interactive state, and never
               .btn-disabled, which sets pointer-events: none and would suppress the tooltip a mouse
               user reads for the why. That reason text is the wrapping Tooltip's, never a native
               title attribute. -->
          <Tooltip text={figureEditor.figureLabel}>
            <button
              type="button"
              class="btn btn-sm btn-ghost btn-square cairn-btn-guarded"
              class:cursor-not-allowed={!figureEditor.figureAvailable}
              aria-haspopup="dialog"
              aria-label={figureEditor.figureLabel}
              aria-disabled={!figureEditor.figureAvailable}
              onclick={openFigure}
            >
              <ImageIcon class="h-4 w-4" aria-hidden="true" />
            </button>
          </Tooltip>
        {/snippet}
        {#snippet moreExtra(closeMenu: () => void)}
          <!-- Below sm only: the toolbar's one overflow is where Write/Preview, the
               postures, the writing modes, and the word count all land once the card footer stops
               rendering at this width (see the footer's sm:flex gate above). Markdown help
               does NOT fold in here: the toolbar's persistent "?" control
               already reaches it at every width, so this popover would otherwise carry a second,
               redundant "Markdown help" affordance. Each remaining item mirrors an existing
               sm-and-up control's handler exactly, so picking one here has the identical effect as
               its standing counterpart; closeMenu dismisses the popover the way EditorToolbar's
               moreItems picks do. sm:hidden on every <li> here keeps them out of the way at sm
               and up, where the real controls stand on their own. -->
          {@render moreDivider()}
          {@render moreToggle('Write', preview.mode === 'write', () => { preview.setMode('write'); closeMenu(); })}
          {@render moreToggle('Preview', preview.mode === 'preview', () => { preview.setMode('preview'); closeMenu(); })}
          {@render moreDivider()}
          {@render moreToggle('Prose', prefs.surface === 'prose', () => { prefs.setSurface('prose'); closeMenu(); })}
          {@render moreToggle('Wide', prefs.surface === 'markup', () => { prefs.setSurface('markup'); closeMenu(); })}
          {@render moreDivider()}
          {@render moreToggle('Focus mode', prefs.focusMode, () => { prefs.setFocusMode(!prefs.focusMode); closeMenu(); })}
          {@render moreToggle('Typewriter', prefs.typewriter, () => { prefs.setTypewriter(!prefs.typewriter); closeMenu(); })}
          {#if offersSpellcheckToggle}
            {@render moreToggle('Spellcheck', spellcheck, () => { prefs.setSpellcheck(!spellcheck); closeMenu(); })}
          {/if}
          {@render moreToggle('Zen', prefs.zen, () => { setZen(!prefs.zen); closeMenu(); })}
          {@render moreDivider()}
          <li class="sm:hidden">
            <span class="pointer-events-none px-3 py-1.5 type-meta text-muted tabular-nums">{wordLabel}</span>
          </li>
        {/snippet}
      </EditorToolbar>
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
           controls, word count included, into the toolbar's More popover (EditorToolbar's
           moreExtra snippet above), so nothing here is lost, only relocated. Gated on the live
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

  <!-- The details slide-over: a fixed panel below the band, the frontmatter groups behind a
       Details/close header. It stays physically inside the edit form so its uncontrolled fields
       submit; `hidden` when closed takes it out of the a11y tree and the tab order while its
       display:none fields still post. role="region" with aria-label names it for assistive tech;
       focus moves to the close button on open and back to the trigger on close (the
       region-with-focus-management pattern). Its top offset follows the band: top-16 at sm and up,
       max-sm:top-12 below sm, matching the desk route's 48px band (EditPage is always a desk
       route, so the narrower offset applies unconditionally). -->
  <aside
    role="region"
    aria-label="Entry details"
    hidden={!detailsOpen}
    class="fixed right-0 top-16 max-sm:top-12 bottom-0 z-30 w-[19rem] overflow-y-auto border-l border-[var(--cairn-card-border)] bg-base-100 p-4 max-sm:pb-24 shadow-[var(--cairn-shadow)]"
  >
    <!-- The panel header: the Details eyebrow and the close button. The eyebrow is a plain span
         (not a legend), so the three group legends below still read as the only sidebar legends. -->
    <div class="mb-3.5 flex items-center justify-between">
      <span class="type-label font-semibold uppercase tracking-[0.08em] text-muted">Details</span>
      <button
        bind:this={detailsClose}
        type="button"
        class="btn btn-ghost btn-xs btn-square max-sm:min-h-11 max-sm:min-w-11"
        aria-label="Close details"
        onclick={closeDetails}
      >
        <svg xmlns="http://www.w3.org/2000/svg" class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
      </button>
    </div>
    <!-- Three labeled groups. Each group is its fieldset so its eyebrow is a real legend that
         screen readers announce with the fields it holds. -->
    <div class="flex flex-col gap-section">
      <DetailsPanel
        bind:this={detailsPanel}
        fields={detailFields}
        frontmatter={data.frontmatter}
        targets={data.linkTargets}
        markFieldsDirty={submit.markFieldsDirty}
        mediaLibrary={mediaLibrary}
        conceptId={data.conceptId}
        id={data.id}
        onuploaded={(record) => (uploadedRecords = [...uploadedRecords, record])}
        onheroneedsalt={(name, n) => (heroNeedsAlt = { ...heroNeedsAlt, [name]: n })}
        {icons}
        orphanTags={data.orphanTags}
      />
      {#if draftField}
      <fieldset class="m-0 flex min-w-0 flex-col gap-label border-0 p-0">
      <legend class={eyebrowClass}>Visibility</legend>
        <label class="label cursor-pointer justify-start gap-2">
          <input class="checkbox checkbox-sm" type="checkbox" name="draft" checked={data.frontmatter.draft === true} />
          <span class="type-body">Hidden</span>
        </label>
        <p class="type-meta text-muted">Hidden entries stay off the site's lists and feeds, even when published.</p>
      </fieldset>
      {/if}
      <fieldset class="m-0 flex min-w-0 flex-col gap-label border-0 p-0">
      <legend class={eyebrowClass}>{data.routable ? 'Address' : 'Name'}</legend>
        <div class="flex items-center justify-between gap-2">
          <code class="min-w-0 break-all type-meta text-muted">{data.routable ? `/${data.slug}` : data.slug}</code>
          <button
            type="button"
            class="btn btn-ghost btn-sm shrink-0"
            aria-haspopup="dialog"
            onclick={() => renameDialog?.open()}
          >
            {data.routable ? 'Change address' : 'Rename'}
          </button>
        </div>
      </fieldset>
      <ShareLinkPanel conceptId={data.conceptId} entryId={data.id} {csrf} />
      {#if data.conceptId === FRAGMENTS_CONCEPT_ID}
        <!-- The where-used surface (spec section on reuse): a fragment's edit screen names its
             consumers, the same data.inboundLinks the delete guard blocks on, so an author sees the
             blast radius before publishing rather than only when a delete refuses. Read-only, no new
             colors or badges, following the group idiom above. -->
        <fieldset class="m-0 flex min-w-0 flex-col gap-label border-0 p-0">
          <legend class={eyebrowClass}>Included in</legend>
          {#if data.inboundLinks.length}
            <p class="type-meta text-muted">
              Included in {data.inboundLinks.length} {data.inboundLinks.length === 1 ? 'entry' : 'entries'}.
            </p>
            <ul role="list" class="flex list-none flex-col gap-1 p-0">
              {#each data.inboundLinks as link (link.concept + '/' + link.id)}
                <li>
                  <a class="link type-meta" href={`/admin/${link.concept}/${link.id}`}>{link.title}</a>
                </li>
              {/each}
            </ul>
          {:else}
            <p class="type-meta text-muted">Not included anywhere yet.</p>
          {/if}
        </fieldset>
      {/if}
    </div>
  </aside>
</form>

<!-- The below-sm bottom action bar and the floating zen chip; see EditActionBar.svelte. -->
<EditActionBar {submit} {narrow} zen={prefs.zen} onexitzen={() => setZen(false)} bind:publishButton />

<!-- The toolbar's insert dialogs, mounted headless outside the edit form: each holds its
     <form>, and a form nested in a form is invalid HTML the parser repairs by dropping the outer
     tag, which breaks the SSR'd document and hydration. The toolbar snippet's triggers drive them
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
     seeding its fields from the new caption/role. The native <dialog> gives the focus trap and Escape
     for free, and the close event (the X, the backdrop, Escape, and the apply path all fire it) clears
     the snapshot so the host state matches the closed dialog. -->
<dialog
  class="modal"
  aria-labelledby="cairn-figure-dialog-title"
  bind:this={figureDialog}
  onclose={() => figureEditor.closePrefill()}
>
  <div class="modal-box max-w-sm">
    <div class="mb-3 flex items-center justify-between">
      <h2 id="cairn-figure-dialog-title" class="flex items-center gap-2 type-heading font-bold font-[family-name:var(--font-display)]">
        <ImageIcon class="h-4 w-4 text-[var(--color-accent)]" aria-hidden="true" />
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
  <form method="dialog" class="modal-backdrop">
    <button tabindex="-1" aria-label="Close">close</button>
  </form>
</dialog>

<!-- The lifecycle dialogs, mounted headless: the header's overflow menu drives them through their
     exported open(). Their POST forms call submit.markLeaving so the leave guard stands down. -->
<RenameDialog
  bind:this={renameDialog}
  conceptId={data.conceptId}
  id={data.id}
  singular={data.singular}
  slug={data.slug}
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
  <dialog
    class="modal"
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
  </dialog>
{/if}

<!-- The no-op confirmation: tidy found nothing to fix. Quiet, never an empty review. -->
{#if tidyController.tidyNoop}
  <dialog
    class="modal"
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
  </dialog>
{/if}

<!-- A refused, failed, or rejected tidy: the honest message; the document is unchanged. -->
{#if tidyController.tidyMessage}
  <dialog
    class="modal"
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
  </dialog>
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
  <dialog class="modal" aria-labelledby="cairn-discard-dialog-title" bind:this={discardDialog} onclose={() => (discardOrigin = refocusDialogOrigin(discardOrigin))}>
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
    <form method="dialog" class="modal-backdrop">
      <button tabindex="-1" aria-label="Close">close</button>
    </form>
  </dialog>
{/if}

<style>
  /* Naming hooks with no visual role of their own: each element's real styling rides on the
     Tailwind utilities already in its class attribute. Each rule carries only an inert custom
     property, never read anywhere, since an empty ruleset both fails svelte-check's lint and
     (were it `all: revert` instead) would sit unlayered and outrank the sibling Tailwind
     utilities the cascade layers otherwise protect. This is a co-located, self-documenting
     declaration of the class name, replacing a JSON allowlist entry a rename would silently
     orphan. */
  .cairn-feedback,
  .cairn-preview-frame {
    --cairn-naming-hook: true;
  }

  /* EditorToolbar.svelte's .menu-divider carries the identical naming hook and reason. */
  .menu-divider {
    --cairn-naming-hook: true;
  }

  /* The zen-mode toggle's naming hook; it also happens to be the unrelated localStorage
     preference key of the same name (coincidence, not a dependency). */
  .cairn-editor-zen {
    --cairn-naming-hook: true;
  }
</style>
