<!--
@component
The edit screen's two fixed controls outside the band: the bottom action bar below sm, and the
floating zen chip.

The bar: Save and Publish leave the band below sm (audit finding 1: the top-right pair measured
31-32px there, under the 44px floor, and sat in the one-handed dead zone) for a bar fixed to the
bottom of the visual viewport, each button at least 44px tall (min-h-11). Both ride
form="cairn-edit-form" the way the band's pair in EditDesk.svelte does, including the identical
guarded-Publish pattern and reason (`publishButton` binds here too; both Publish buttons carry the
same formaction, so it makes no difference which one a `bind:this` on two always-mounted elements
lands on). Both branches render unconditionally, so which one is reachable is a `narrow`-driven
`inert`, not an `{#if}`: `inert` removes this branch from the accessibility tree and from
role-based test locators when not narrow, independently of computed display, so a role- or
text-based test locator, and a real screen reader, never sees two controls sharing one accessible
name. The sr-only default submit in the band always precedes this bar in tree order (the band
renders ahead of the form-external bar), so Enter-in-a-field keeps saving rather than publishing
either way. The bar's vertical padding plus env(safe-area-inset-bottom) keeps it off the physical
screen edge (a bar flush against the bottom edge reads as hard-smashed); staying above an open
keyboard depends on EditPage's interactive-widget viewport hint. The `{#if}` here gates only zen,
which drops the whole chrome (topbar, sidebar, this bar) at every width per the design system's
context model, the same gate the band and the footer strip use; narrowing the composition below
sm stays an attribute, not a second condition on this gate, so a phone under zen never gets this
bar back through a stale-condition gap.
-->
<script lang="ts">
  import { Tooltip } from '../admin-toolkit/index.js';
  import type { createEditSubmit } from './edit-submit.svelte.js';

  interface Props {
    /** The save and publish state the bar's pair and the chip's save state read. */
    submit: Pick<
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
    /** True below the sm breakpoint, the only width where the bar is reachable. */
    narrow: boolean;
    /** True under zen, which drops the bar and shows the chip. */
    zen: boolean;
    /** Leave zen, from the chip's Exit button. */
    onexitzen: () => void;
    /** The bar's Publish submitter, bound for the host's Ctrl/Cmd+Shift+S chord. */
    publishButton?: HTMLButtonElement | null;
  }

  let { submit, narrow, zen, onexitzen, publishButton = $bindable(null) }: Props = $props();

  // The zen chip's mount lifecycle, kept apart from EditPage's setZen() so that function's
  // flushSync focus sequence stays untouched. Entering zen mounts the chip at once, the same
  // instant an `{#if zen}` gate would; leaving zen keeps it mounted through its CSS
  // exit fade and unmounts only once that fade has had time to play, so the exit the chip's
  // style block describes is a transition a reader actually sees rather than an instant removal.
  // The wait is a fixed timer rather than a `transitionend` listener: the class removal that
  // starts the fade and the effect that would attach the listener both run inside the same
  // reactive flush, which can race the browser's transition-start bookkeeping and drop the
  // event under load, where a timer cannot be dropped. The margin sits just past the exit
  // duration token (110ms), not the CSS transition itself, so a JS scheduling delay never
  // truncates the fade a reader actually sees, while keeping the chip's dead-click tail
  // (mitigated separately by `pointer-events: none` on the exiting chip, see the style block
  // below) as short as the fade allows. A reduced-motion reader gets no fade in either direction
  // and unmounts at once instead of waiting out a timer with nothing to show.
  const CHIP_EXIT_WAIT_MS = 200;
  let chipMounted = $state(false);
  $effect(() => {
    if (zen) {
      chipMounted = true;
      return;
    }
    if (!chipMounted) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    if (reduced) {
      chipMounted = false;
      return;
    }
    const timer = window.setTimeout(() => {
      chipMounted = false;
    }, CHIP_EXIT_WAIT_MS);
    return () => window.clearTimeout(timer);
  });
</script>

{#if !zen}
  <!-- Chrome fade, the carve-out band: the bar leaves but stays nearby, ready to reappear, so it
       fades at quick on the admin root's default standard curve rather than the exit curve's
       one-band reduction the offset itself takes. cairn-chrome-fade's rule (cairn-admin.css)
       keys the transition and its @starting-style entrance under the drawer content's
       data-cairn-zen-used marker, so the fade plays only on the return from zen, never on the
       first paint that mounts this bar with nothing to return from. The departure is instant,
       since the bar leaves the DOM outright. -->
  <div
    data-testid="cairn-edit-actionbar"
    class="cairn-chrome-fade fixed inset-x-0 bottom-0 z-40 flex items-center gap-2 border-t border-[var(--cairn-card-border)] bg-base-100 px-3 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] sm:hidden"
    hidden={!narrow}
    inert={!narrow}
  >
    <Tooltip text={submit.publishGuardReason ?? ''}>
      <button
        bind:this={publishButton}
        type="submit"
        form="cairn-edit-form"
        formaction={submit.publishFormAction}
        class="btn btn-outline btn-primary cairn-btn-guarded tracking-small-semibold min-h-11 flex-1"
        class:cursor-not-allowed={!submit.publishActionable}
        aria-disabled={submit.publishActionable ? undefined : true}
        aria-label={submit.publishGuardName}
        disabled={submit.busy}
        onclick={submit.onPublishClick}
      >
        {#if submit.publishing}<span class="loading loading-spinner loading-sm" aria-hidden="true"></span> Publishing…{:else}Publish{/if}
      </button>
    </Tooltip>
    <button type="submit" form="cairn-edit-form" class="btn btn-primary tracking-small-semibold min-h-11 flex-1" disabled={submit.saveBlocked}>
      {#if submit.saving}<span class="loading loading-spinner loading-sm" aria-hidden="true"></span> Saving…{:else}Save{/if}
    </button>
  </div>
{/if}

<!-- The floating zen chip (the mockup's .zen-chip): fixed top-right, it carries the two things the
     WordPress/Ghost rule says never disappear under zen, the live save state and the way out. The
     save-state span mirrors the band's, so the warning dot flips with `dirty` live; the Exit button
     restores the chrome, with the Esc hint as the secondary cue. It mounts on entering zen and
     stays mounted, `inert`, through its exit fade before the chipMounted effect above unmounts
     it, so it never disappears mid-fade the way an `{#if zen}` gate would. -->
{#if chipMounted}
  <div
    class="cairn-zen-chip fixed right-4.5 top-3.5 z-40 flex items-center gap-2 rounded-box border border-[var(--cairn-card-border)] bg-base-100 px-2.5 py-1.5 type-meta text-muted shadow-[var(--cairn-shadow)]"
    class:zen-active={zen}
    inert={!zen}
  >
    <span class="cairn-save-state flex items-center gap-1.5" aria-live="off">
      {#if submit.dirty}<span class="h-1.5 w-1.5 shrink-0 rounded-full bg-warning" aria-hidden="true"></span>{:else}<span class="h-1.5 w-1.5 shrink-0 rounded-full bg-success" aria-hidden="true"></span>{/if}
      {submit.dirty ? 'Unsaved changes' : 'Saved'}
    </span>
    <span class="opacity-50" aria-hidden="true">·</span>
    <button
      type="button"
      class="inline-flex items-center cursor-pointer text-muted underline [text-decoration-color:color-mix(in_oklab,currentColor_40%,transparent)] [text-underline-offset:2px] hover:text-[var(--color-primary)]"
      onclick={() => onexitzen()}
    >
      <!-- The Esc hint is meaningless on a touch device (no Esc key to press), so it gates on
           pointer:coarse rather than hiding by viewport width, which does not track touch capability
           on a tablet. -->
      Exit zen<kbd class="ml-1.5 inline-block rounded-field border border-[var(--cairn-card-border)] px-1 type-chip no-underline pointer-coarse:hidden" aria-hidden="true">Esc</kbd>
    </button>
  </div>
{/if}

<style>
  /* The save-state naming hook: no visual role of its own, for the reason EditPage.svelte's
     hooks give. */
  .cairn-save-state {
    --cairn-naming-hook: true;
  }

  /* The zen chip's real entrance and exit, the two things WordPress/Ghost say never disappear
     under zen carried on a surface that itself appears and disappears. The zen-active class
     (bound to `zen`, not to whether the chip is mounted) carries the direction: its absence
     is the resting-hidden state the chip's script keeps the element mounted through on the
     way out, at quick on the exit curve with no delay, since the finger that opened the exit is
     already on the glass; its presence is the state the chip animates to on mount, at base on
     the entrance curve after a 110ms delay so the chip does not compete with the chrome regions
     leaving the same frame. @starting-style targets only the zen-active state, since that is the
     one a fresh mount actually reaches (the chip only ever mounts already zen-active). The
     entrance delay lives inside a prefers-reduced-motion: no-preference guard; a reduced-motion
     reader gets transition: none in both directions and the chip's script unmounts it at
     once rather than waiting out a fade timer with nothing to show. */
  .cairn-zen-chip {
    opacity: 0;
    pointer-events: none;
    transition: opacity var(--cairn-dur-quick) var(--cairn-ease-exit);
  }
  .cairn-zen-chip.zen-active {
    opacity: 1;
    pointer-events: auto;
  }
  @starting-style {
    .cairn-zen-chip.zen-active {
      opacity: 0;
    }
  }
  @media (prefers-reduced-motion: no-preference) {
    .cairn-zen-chip.zen-active {
      transition: opacity var(--cairn-dur-base) var(--cairn-ease-entrance) 110ms;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .cairn-zen-chip,
    .cairn-zen-chip.zen-active {
      transition: none;
    }
  }
</style>
