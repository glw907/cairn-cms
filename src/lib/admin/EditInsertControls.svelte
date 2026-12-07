<!--
@component
The edit screen's toolbar with its host controls filled in. The Insert group holds the block,
link, fragment, image, Tidy, and Figure triggers; the below-sm More popover gains the
Write/Preview pair, the postures, the writing modes, Zen, and the word count, the controls the
card footer carries at sm and up.

Every trigger is a plain button. The dialogs it opens hold their own forms, so EditPage mounts
them outside the edit form and this component reaches them only through its callbacks.
-->
<script lang="ts">
  import BlocksIcon from '@lucide/svelte/icons/blocks';
  import SquarePenIcon from '@lucide/svelte/icons/square-pen';
  import LinkIcon from '@lucide/svelte/icons/link';
  import FileSymlinkIcon from '@lucide/svelte/icons/file-symlink';
  import PuzzleIcon from '@lucide/svelte/icons/puzzle';
  import ImageIcon from '@lucide/svelte/icons/image';
  import SparklesIcon from '@lucide/svelte/icons/sparkles';
  import { Tooltip } from '../admin-toolkit/index.js';
  import EditorToolbar from './EditorToolbar.svelte';
  import type { FormatKind } from './markdown-format.js';
  import type { createEditPreview } from './edit-preview.svelte.js';
  import type { createEditorPreferences } from './editor-preferences.svelte.js';
  import type { createBlockEdit } from './edit-block.svelte.js';
  import type { createFigureEditor } from './figure-editor.svelte.js';
  import type { createTidyController } from './tidy-controller.svelte.js';

  interface Props {
    /** Apply a markdown transform to the editor's current selection. */
    format: (kind: FormatKind) => void;
    /** The Write/Preview pane and the preview device, which the toolbar and the More pair drive. */
    preview: Pick<ReturnType<typeof createEditPreview>, 'mode' | 'setMode' | 'device' | 'setDevice'>;
    /** The per-browser writing preferences the More toggles read and flip. */
    prefs: Pick<
      ReturnType<typeof createEditorPreferences>,
      'surface' | 'focusMode' | 'typewriter' | 'zen' | 'setSurface' | 'setFocusMode' | 'setTypewriter' | 'setSpellcheck'
    >;
    /** Whether the editor runs with spellcheck, after a mounting context's override. */
    spellcheck: boolean;
    /** False under a mounting context's spellcheck override, which hides the Spellcheck pick. */
    offersSpellcheckToggle: boolean;
    /** Enter or leave zen, moving focus off any control zen hides. */
    setZen: (on: boolean) => void;
    /** The body's prose word count, already worded ("1 word", "12 words"). */
    wordLabel: string;
    /** Disables the insert triggers: in Preview, under a tidy review, and while a request runs. */
    insertDisabled: boolean;
    /** Whether the registry offers an insertable block, which shows the two block triggers. */
    hasComponents: boolean;
    /** Whether this entry can include a fragment, which shows the fragment trigger. */
    fragmentPickerAvailable: boolean;
    /** Whether the site turns Tidy on, which shows its trigger. */
    tidyEnabled: boolean;
    /** The Edit-block control's state and action for the block at the caret. */
    blockEdit: Pick<ReturnType<typeof createBlockEdit>, 'editBlockReason' | 'editBlockUnavailable' | 'editBlock'>;
    /** The tidy flow, for its busy flag and its request. */
    tidy: Pick<ReturnType<typeof createTidyController>, 'tidyBusy' | 'runTidy'>;
    /** The Figure control's label and availability for the image at the caret. */
    figure: Pick<ReturnType<typeof createFigureEditor>, 'figureLabel' | 'figureAvailable'>;
    /** Open the block insert dialog. */
    oninsertblock: () => void;
    /** Open the web link dialog. */
    onweblink: () => void;
    /** Open the page link picker. */
    onlinkpage: () => void;
    /** Open the fragment picker. */
    onfragment: () => void;
    /** Open the media insert popover on its chooser. */
    onimage: () => void;
    /** Open the figure dialog over the image at the caret. */
    onfigure: () => void;
    /** Open the Markdown help sheet from the toolbar's "?" control. */
    onhelp: () => void;
  }

  let {
    format,
    preview,
    prefs,
    spellcheck,
    offersSpellcheckToggle,
    setZen,
    wordLabel,
    insertDisabled,
    hasComponents,
    fragmentPickerAvailable,
    tidyEnabled,
    blockEdit,
    tidy,
    figure,
    oninsertblock,
    onweblink,
    onlinkpage,
    onfragment,
    onimage,
    onfigure,
    onhelp,
  }: Props = $props();
</script>

<!-- The below-sm More popover items, shared so every fold-in control keeps one shape. moreCheck is
     the same active-state glyph ConceptList's check() draws; moreToggle renders one aria-pressed
     <li>, its `act` closure carrying both the state change and the passed closeMenu; moreDivider is
     the sm-hidden separator between clusters. -->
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

<EditorToolbar
  {format}
  mode={preview.mode}
  onMode={preview.setMode}
  device={preview.device}
  onDevice={preview.setDevice}
  onHelp={onhelp}
>
  {#snippet insertControls()}
    <!-- Icon buttons like the format strip beside them: the labels live in aria-label and a
         Tooltip, so the Insert group reads as part of one instrument strip. -->
    {#if hasComponents}
      <Tooltip text="Insert block">
        <button
          type="button"
          class="btn btn-sm btn-ghost btn-square"
          aria-haspopup="dialog"
          aria-label="Insert block"
          disabled={insertDisabled}
          onclick={oninsertblock}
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
        onclick={onweblink}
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
        onclick={onlinkpage}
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
          onclick={onfragment}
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
        onclick={onimage}
      >
        <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.75" d="M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.75" d="M9 7a2 2 0 1 0 0 4 2 2 0 0 0 0-4z" />
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.75" d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
        </svg>
      </button>
    </Tooltip>
    {#if tidyEnabled}
      <!-- Tidy: the single desk entry point for the light copy-edit. A labelled
           accent-quiet action (something you invoke, not a format you toggle). Disabled in
           Preview, while a review is open, and while a request is in flight. -->
      <Tooltip text="Tidy: a light copy-edit you review before accepting">
        <button
          type="button"
          class="btn btn-sm btn-ghost gap-1.5"
          aria-label="Tidy"
          disabled={insertDisabled || tidy.tidyBusy}
          onclick={tidy.runTidy}
        >
          <SparklesIcon class="h-4 w-4" aria-hidden="true" />Tidy
        </button>
      </Tooltip>
    {/if}
    <!-- The Figure control: always rendered, enabled only when the caret sits on a media image
         (and the Write surface is up). It never mounts or unmounts on caret movement; only its
         enabled state changes (the Edit-block pattern). The unavailable state uses aria-disabled,
         not the native disabled attribute, so the control stays focusable and its reason reaches
         assistive technology; the open handler early-returns so the dead click is inert. The
         dimming rides daisyUI's [aria-disabled] treatment (icon color, plus the cairn-btn-guarded
         background raise in cairn-admin.css for this ghost variant), like Publish; no opacity
         utility rides on top, since a second dimming here read as a rendering gap.
         cursor-not-allowed still names the non-interactive state, and never .btn-disabled, which
         sets pointer-events: none and would suppress the tooltip a mouse user reads for the why.
         That reason text is the wrapping Tooltip's, never a native title attribute. -->
    <Tooltip text={figure.figureLabel}>
      <button
        type="button"
        class="btn btn-sm btn-ghost btn-square cairn-btn-guarded"
        class:cursor-not-allowed={!figure.figureAvailable}
        aria-haspopup="dialog"
        aria-label={figure.figureLabel}
        aria-disabled={!figure.figureAvailable}
        onclick={onfigure}
      >
        <ImageIcon class="h-4 w-4" aria-hidden="true" />
      </button>
    </Tooltip>
  {/snippet}
  {#snippet moreExtra(closeMenu: () => void)}
    <!-- Below sm only: the toolbar's one overflow is where Write/Preview, the postures, the
         writing modes, and the word count all land once the card footer stops rendering at this
         width. Markdown help does NOT fold in here: the toolbar's persistent "?" control already
         reaches it at every width, so this popover would otherwise carry a second, redundant
         "Markdown help" affordance. Each remaining item mirrors an existing sm-and-up control's
         handler exactly, so picking one here has the identical effect as its standing
         counterpart; closeMenu dismisses the popover the way EditorToolbar's moreItems picks do.
         sm:hidden on every <li> here keeps them out of the way at sm and up, where the real
         controls stand on their own. -->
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

<style>
  /* A naming hook with no visual role of its own, the same inert custom property and reason as
     EditorToolbar.svelte's .menu-divider. */
  .menu-divider {
    --cairn-naming-hook: true;
  }
</style>
