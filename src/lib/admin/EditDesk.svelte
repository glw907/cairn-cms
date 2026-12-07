<!--
@component
The edit screen's desk controls, which CairnAdminShell renders in the one header band through the
topbar context portal, to the right of the breadcrumb (the way back). Two clusters: the
document status behind a hairline (status badge, save-state) and the actions split by a
second hairline into the quiet pair (Details, overflow) and the lifecycle pair
(Publish, Save). The breadcrumb itself stays in CairnAdminShell, so the duplicate is gone.

EditPage owns every dialog the overflow menu opens and the details slide-over the Details trigger
toggles; this component renders the triggers and calls back. It owns the overflow menu's popover
state, since nothing outside the band reads it.
-->
<script lang="ts">
  import ChevronLeftIcon from '@lucide/svelte/icons/chevron-left';
  import EyeOffIcon from '@lucide/svelte/icons/eye-off';
  import PanelRightIcon from '@lucide/svelte/icons/panel-right';
  import { StatusChip, Tooltip } from '../admin-toolkit/index.js';
  import type { EditData } from '../sveltekit/content-routes.js';
  import type { createEditSubmit } from './edit-submit.svelte.js';
  import type { createTidyController } from './tidy-controller.svelte.js';

  interface Props {
    /** The entry the screen edits: its concept, id, labels, frontmatter, and publish state. */
    data: Pick<EditData, 'conceptId' | 'id' | 'label' | 'title' | 'frontmatter' | 'pending' | 'published'>;
    /** The save and publish state the band's status and lifecycle pair read. */
    submit: Pick<
      ReturnType<typeof createEditSubmit>,
      | 'dirty'
      | 'saveState'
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
    /** The tidy flow, for the Undo tidy chip shown right after an apply. */
    tidy: Pick<ReturnType<typeof createTidyController>, 'tidyApplied' | 'undoTidy'>;
    /** True below the sm breakpoint, where the compact band and the bottom action bar take over. */
    narrow: boolean;
    /** Whether the details slide-over is open, mirrored into the triggers' aria-expanded. */
    detailsOpen: boolean;
    /** Open or close the details slide-over. */
    ontoggledetails: () => void;
    /** The shell's theme toggle, folded into the overflow menu below sm; absent outside a themed shell. */
    themeToggleFold?: () => void;
    /** The shell's live theme, for the folded toggle's label. */
    currentTheme?: 'cairn-admin' | 'cairn-admin-dark';
    /** Open the discard window; focus returns to `origin` when it closes. */
    ondiscard: (origin: HTMLElement | null) => void;
    /** Open the delete window; focus returns to `origin` when it closes. */
    ondelete: (origin: HTMLElement | null) => void;
    /** The Details trigger, bound so the host returns focus to it when the slide-over closes. */
    detailsTrigger?: HTMLButtonElement | null;
    /** The band's Publish submitter, bound for the host's Ctrl/Cmd+Shift+S chord. */
    publishButton?: HTMLButtonElement | null;
  }

  let {
    data,
    submit,
    tidy,
    narrow,
    detailsOpen,
    ontoggledetails,
    themeToggleFold,
    currentTheme,
    ondiscard,
    ondelete,
    detailsTrigger = $bindable(null),
    publishButton = $bindable(null),
  }: Props = $props();

  // The header's status badge, in ConceptList's vocabulary, four states: New (never landed on
  // main, whether or not it has a pending branch yet), Edited (a pending branch over a published
  // copy), and Published (main matches, nothing pending). `data.pending` alone cannot carry this:
  // a brand-new entry is `pending: false, published: false` and must still read New, not Published.
  // All three render on StatusChip's quiet register, the same mapping ConceptList's status
  // column uses: the label text itself carries the distinguishing signal, not a fill color, so the
  // desk band and the concept list speak one chip vocabulary instead of two.
  const status = $derived.by(() => {
    if (data.pending) return data.published ? 'Edited' : 'New';
    return data.published ? 'Published' : 'New';
  });

  // The below-sm compact band has room for exactly one status pill, never the
  // desktop's separate status badge, Hidden badge, and save-state text side by side (audit
  // finding 1's 320px triple: Published + Hidden + a dirty edit). The pill's visible content
  // carries the eye-off glyph and the dirty dot (see the markup below); this aria-label
  // spells the same three signals out as one phrase (e.g. "Published, hidden, unsaved changes"),
  // so the accessible name says everything the two dropped badges used to say on their own.
  const pillAriaLabel = $derived(
    [status, data.frontmatter.draft === true ? 'hidden' : null, submit.saveState ? submit.saveState.toLowerCase() : null]
      .filter((part): part is string => !!part)
      .join(', '),
  );

  // The More actions button: the delete and discard windows restore focus here, since the menu
  // item that opened one is gone once the popover closes.
  let actionsTrigger = $state<HTMLButtonElement | null>(null);
  // The band overflow menu's popover element and its open state, mirrored from the toggle
  // event into aria-expanded on the trigger.
  let actionsMenu = $state<HTMLUListElement | null>(null);
  let actionsOpen = $state(false);

  // An overflow-menu pick runs its action, then dismisses the popover menu. Opening a modal
  // dialog already closes an auto popover, so the explicit hide fires only when the menu is
  // still up.
  function pickAction(action: () => void) {
    action();
    if (actionsMenu?.matches(':popover-open')) actionsMenu.hidePopover();
  }
</script>

<div class="ml-2 flex min-w-0 flex-1 items-center gap-3 max-sm:ml-0 max-sm:gap-1">
  {#if narrow}
    <!-- The below-sm compact band (https://github.com/glw907/cairn-cms/blob/pre-agent-first/docs/internal/record/2026-07-15-design-arc-log.md):
         the way back to the concept list, the document title as read-only truncating text (not
         the input, which lives with the manuscript), and one status pill. The pill folds the
         Hidden signal in as the eye-off glyph and carries the dirty dot beside it, so the rare
         Published + Hidden + dirty triple that used to need three widgets in the 320px band
         needs exactly one here; pillAriaLabel spells the same triple out as a full phrase for
         assistive tech. This replaces the desktop status cluster below outright (an `{#if}`, not
         a CSS-hidden duplicate): a fixed control living twice in the DOM with the same
         accessible name is ambiguous to any role- or text-based query regardless of which copy
         CSS would show, so exactly one of the two renders at a time, driven by the live `narrow`
         match. -->
    <div class="flex min-w-0 flex-1 items-center gap-1.5">
      <Tooltip text={`Back to ${data.label}`}>
        <a
          href={`/admin/${data.conceptId}`}
          class="btn btn-ghost btn-square min-h-11 min-w-11 shrink-0"
          aria-label={`Back to ${data.label}`}
        >
          <ChevronLeftIcon class="h-4 w-4" aria-hidden="true" />
        </a>
      </Tooltip>
      <span class="min-w-0 flex-1 truncate type-body font-semibold">{data.title}</span>
      <!-- The chip is now the toolkit's StatusChip, which publishes no `role` and no
           `aria-label` prop, so both live on this wrapping span instead. `role="status"` gives
           the wrapper a non-generic role so `aria-label` actually reaches assistive tech:
           ARIA-in-HTML drops aria-label on a plain span's default `generic` role, and nothing
           else here carries the accessible name. `status` is also the right semantics (a live
           summary of transient document state), unlike StatusChip's sr-only-legend pattern,
           which fits a self-explanatory visible label plus optional clarifying text rather than
           a name that must fully replace three icon-only signals at once. -->
      <span class="inline-flex shrink-0 items-center gap-1" role="status" aria-label={pillAriaLabel}>
        {#if data.frontmatter.draft === true}<EyeOffIcon class="h-3 w-3" aria-hidden="true" />{/if}
        <StatusChip label={status} />
      </span>
      {#if submit.dirty}<span class="h-1.5 w-1.5 shrink-0 rounded-full bg-warning" aria-hidden="true"></span>{/if}
    </div>
  {:else}
    <!-- The document status, fenced off by a hairline on its left. sm and up only (see the
         `{#if narrow}` branch above for the below-sm compact pill this replaces). -->
    <div class="flex min-w-0 items-center gap-2.5 border-l border-[var(--cairn-card-border)] pl-3">
      <StatusChip label={status} />
      {#if data.frontmatter.draft === true}
        <StatusChip label="Hidden" register="outline" />
      {/if}
      <!-- The save-state indicator eases in and out; the admin sheet's prefers-reduced-motion rule
           squashes the transition for editors who asked for that. -->
      <span
        class="cairn-save-state flex items-center gap-1.5 type-meta text-muted transition-opacity"
        class:opacity-0={!submit.saveState}
        aria-live="off"
      >
        {#if submit.dirty}<span class="h-1.5 w-1.5 shrink-0 rounded-full bg-warning" aria-hidden="true"></span>{/if}
        <span>{submit.saveState}</span>
      </span>
      {#if tidy.tidyApplied}
        <!-- The session-level Undo tidy (graft 6): surfaced right after Apply, dismissed on the next
             edit. Ordinary editor Undo covers it mechanically (the apply is one history entry); this
             chip names it so the author knows the whole tidy is one move back. -->
        <span class="flex items-center gap-2 border-l border-[var(--cairn-card-border)] pl-3 type-meta text-muted" data-testid="tidy-undo-chip">
          <span class="inline-flex items-center gap-1 font-semibold cairn-text-success">Tidy applied</span>
          <button type="button" class="underline decoration-[color-mix(in_oklab,currentColor_40%,transparent)] underline-offset-2 hover:text-primary" onclick={tidy.undoTidy}>Undo tidy</button>
        </span>
      {/if}
    </div>
  {/if}

  <div class="ml-auto flex items-center gap-2 border-l border-[var(--cairn-card-border)] pl-3 max-sm:gap-1 max-sm:border-0 max-sm:pl-0">
    <!-- The form's default button, FIRST in the actions cluster (and so first among the form's
         submit buttons in tree order, since the band precedes the form). The default button for
         implicit submission (Enter in a single-line field) is the first form-owned submit button
         in tree order; without this the Publish button would claim it and Enter in the title
         would publish a half-finished edit. This sr-only button carries no formaction (so an
         implicit submit posts ?/save) and mirrors Save's disabled state, so Enter on a clean
         page submits nothing. -->
    <button
      type="submit"
      form="cairn-edit-form"
      class="sr-only"
      tabindex="-1"
      aria-hidden="true"
      disabled={submit.saveBlocked}
    >
      Save
    </button>

    <!-- The quiet pair: the Details panel trigger and the overflow menu. The trigger toggles
         the slide-over; aria-expanded mirrors its state and focus returns here on close. Below
         the sm cutoff the band has no room for both this trigger and the badge/actions beside
         it (the desk band collision fix, audit finding 2), so Details folds into the overflow
         menu below and the standalone trigger hides rather than overlapping its neighbors. -->
    <Tooltip text="Details">
      <button
        bind:this={detailsTrigger}
        type="button"
        class="btn btn-ghost btn-sm btn-square min-h-11 min-w-11 max-sm:hidden"
        aria-label="Details"
        aria-expanded={detailsOpen}
        onclick={ontoggledetails}
      >
        <PanelRightIcon class="h-4 w-4" aria-hidden="true" />
      </button>
    </Tooltip>
    <!-- The overflow menu is the same DaisyUI v5 popover dropdown recipe EditorToolbar's More
         menu uses (click to open, Escape/light-dismiss via the Popover API, anchor-name/
         position-anchor placement). -->
    <Tooltip text="More actions">
      <button
        type="button"
        class="btn btn-ghost btn-sm btn-square min-h-11 min-w-11 shrink-0"
        aria-label="More actions"
        aria-expanded={actionsOpen}
        popovertarget="cairn-edit-actions-menu"
        bind:this={actionsTrigger}
        style="anchor-name:--cairn-edit-actions"
      >
        <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.75" d="M5 12h.01" />
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.75" d="M12 12h.01" />
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.75" d="M19 12h.01" />
        </svg>
      </button>
    </Tooltip>
    <!-- role="list"/"listitem": daisyUI's .menu :where(li) renders every item at
         display: flex, which strips the implicit list role in WebKit/VoiceOver. The two menu-divider <li> keep their role="separator"
         instead: that role is a deliberate, different reading, not a listitem. -->
    <ul
      bind:this={actionsMenu}
      popover="auto"
      id="cairn-edit-actions-menu"
      style="position-anchor:--cairn-edit-actions"
      ontoggle={(e) => (actionsOpen = e.newState === 'open')}
      class="dropdown dropdown-end menu menu-sm bg-base-100 rounded-box w-44 border border-[var(--cairn-card-border)] p-1 shadow-[var(--cairn-shadow)]"
      role="list"
    >
      <!-- The narrow-width fold: below sm this is the only way to reach Details and the theme
           toggle, mirroring the hidden standalone controls above (Details here) and in
           CairnAdminShell (the theme toggle, folded through the topbar holder). Hidden at sm
           and up, where both controls stand on their own. -->
      <li class="sm:hidden" role="listitem">
        <button type="button" aria-expanded={detailsOpen} onclick={() => pickAction(ontoggledetails)}>
          Details
        </button>
      </li>
      {#if themeToggleFold}
        <li class="sm:hidden" role="listitem">
          <button type="button" onclick={() => pickAction(themeToggleFold)}>
            {currentTheme === 'cairn-admin' ? 'Switch to dark mode' : 'Switch to light mode'}
          </button>
        </li>
      {/if}
      <li class="menu-divider sm:hidden my-1 h-px bg-[var(--cairn-card-border)]" role="separator" aria-hidden="true"></li>
      {#if data.published || data.pending}
        <!-- historyLoad 404s for an entry with neither a main file nor a branch, so a brand-new
             entry that has never been saved hides this link rather than offering a dead one.
             History is a plain navigation, not an action, so it stays a link rather than a
             pickAction button: clicking it does not itself dismiss the popover (an anchor click
             inside a popover carries no dismiss behavior of its own), but CairnAdmin's view-branch
             swap unmounts EditPage, and this popover along with it, as part of that navigation.
             A leave guard that cancels the navigation (an unsaved dirty edit) correctly leaves the
             menu open, since nothing unmounted. -->
        <li role="listitem">
          <a href={`/admin/${data.conceptId}/${data.id}/history`}>History</a>
        </li>
        <li class="menu-divider my-1 h-px bg-[var(--cairn-card-border)]" role="separator" aria-hidden="true"></li>
      {/if}
      {#if data.pending}
        <li role="listitem">
          <button type="button" aria-haspopup="dialog" onclick={() => pickAction(() => ondiscard(actionsTrigger))}>
            Discard changes
          </button>
        </li>
      {/if}
      <li role="listitem">
        <button type="button" class="text-error" aria-haspopup="dialog" onclick={() => pickAction(() => ondelete(actionsTrigger))}>
          Delete
        </button>
      </li>
    </ul>

    <!-- The lifecycle pair, sm and up only: this composition moves Save and Publish out of the
         band below sm, onto the fixed bottom action bar EditActionBar.svelte renders
         (both buttons ride the same form="cairn-edit-form" this pair does, so the
         guarded-Publish pattern is identical). Both branches render unconditionally, so paint
         at every width is a first-paint CSS decision (max-sm:hidden here, its sm:hidden
         counterpart on the bottom bar) rather than a post-mount swap. `hidden` states the
         intent for a reader of the markup, but the admin sheet compiles with no Preflight
         (scripts/build/admin-css.input.css imports only tailwindcss/theme.css and
         tailwindcss/utilities.css), so the shipped dist/admin/cairn-admin.css carries no
         [hidden] rule at all and hidden does not itself compute to display: none here; `inert`
         is what actually removes this branch from the accessibility tree and from role-based
         test locators when `narrow`, independently of computed display, so exactly one live
         Save/Publish pair is ever reachable regardless of which branch CSS happens to show. -->
    <div
      class="flex items-center gap-2 border-l border-[var(--cairn-card-border)] pl-3 max-sm:hidden"
      hidden={narrow}
      inert={narrow}
    >
      <!-- Publish always renders (the grounding survey favors permanent visibility over hiding
           the control until a draft exists). Outline keeps Save the single solid primary action;
           Publish reads as its peer. With nothing new to publish it guards rather than hides,
           on the figure-control pattern this repo already owns: aria-disabled (never the native
           attribute, so the control stays focusable and its reason reaches assistive technology),
           the cairn-btn-guarded marker so the tooltip survives DaisyUI's pointer-events
           kill, and a not-allowed cursor rather than .btn-disabled. DaisyUI's [aria-disabled]
           rule supplies the dimming, so no opacity utility rides on top (a second dimming would
           halve the focus ring on this still-focusable control). Native disabled is reserved for
           busy (mid-submit), the one case the guidance sanctions, and aria-disabled is emitted
           only while guarded so the two never contradict. onPublishClick cancels a guarded click's
           submit, since aria-disabled alone blocks nothing. The guard reason reaches a mouse
           and a keyboard user through the wrapping Tooltip, never a native title attribute. -->
      <Tooltip text={submit.publishGuardReason ?? ''}>
        <button
          bind:this={publishButton}
          type="submit"
          form="cairn-edit-form"
          formaction={submit.publishFormAction}
          class="btn btn-outline btn-primary btn-sm cairn-btn-guarded tracking-small-semibold shrink-0"
          class:cursor-not-allowed={!submit.publishActionable}
          aria-disabled={submit.publishActionable ? undefined : true}
          aria-label={submit.publishGuardName}
          disabled={submit.busy}
          onclick={submit.onPublishClick}
        >
          {#if submit.publishing}<span class="loading loading-spinner loading-sm" aria-hidden="true"></span> Publishing…{:else}Publish{/if}
        </button>
      </Tooltip>
      <!-- Save sleeps while the page is clean, agreeing with the band indicator; a new entry
           stays saveable so it can be created as loaded. -->
      <button type="submit" form="cairn-edit-form" class="btn btn-primary btn-sm tracking-small-semibold shrink-0" disabled={submit.saveBlocked}>
        {#if submit.saving}<span class="loading loading-spinner loading-sm" aria-hidden="true"></span> Saving…{:else}Save{/if}
      </button>
    </div>
  </div>
</div>

<style>
  /* Naming hooks with no visual role of their own: each element's real styling rides on the
     Tailwind utilities already in its class attribute. Each rule carries only an inert custom
     property, never read anywhere, for the reason EditPage.svelte's hooks give. */
  .cairn-save-state {
    --cairn-naming-hook: true;
  }

  /* EditorToolbar.svelte's .menu-divider carries the identical naming hook and reason. */
  .menu-divider {
    --cairn-naming-hook: true;
  }
</style>
