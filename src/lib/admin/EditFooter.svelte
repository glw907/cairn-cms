<!--
@component
The editor card's footer, part of the same instrument frame as the toolbar and the surface. The
strip carries the writing environment: the word count, the settled issue count, the Prose/Wide
posture pair, and the focus, typewriter, spellcheck, and zen toggles. The top toolbar acts on the
text; these toggles stand here visible rather than buried in an overflow menu.

EditPage decides when the strip renders (sm and up, outside zen) and owns zen's focus
choreography, so the Zen toggle calls back through `setZen` rather than the preference directly.
-->
<script lang="ts">
  import { segmentTintClass } from './segmented-control.js';
  import type { createEditorPreferences } from './editor-preferences.svelte.js';
  import type { DiagnosticCounts } from './editor-diagnostics-announcer.js';

  interface Props {
    /** The body's prose word count, already worded ("1 word", "12 words"). */
    wordLabel: string;
    /** The editor's settled spelling and style counts, the same report the announcer speaks. */
    diagnosticsCounts: DiagnosticCounts;
    /** The per-browser writing preferences the toggles read and flip. */
    prefs: Pick<
      ReturnType<typeof createEditorPreferences>,
      'surface' | 'focusMode' | 'typewriter' | 'zen' | 'setSurface' | 'setFocusMode' | 'setTypewriter' | 'setSpellcheck'
    >;
    /** Whether the editor runs with spellcheck, after a mounting context's override. */
    spellcheck: boolean;
    /** False under a mounting context's spellcheck override, which hides the Spellcheck toggle. */
    offersSpellcheckToggle: boolean;
    /** Enter or leave zen, moving focus off any control zen hides. */
    setZen: (on: boolean) => void;
  }

  let { wordLabel, diagnosticsCounts, prefs, spellcheck, offersSpellcheckToggle, setZen }: Props = $props();

  // The visible issue count: the same settled spelling-plus-style diagnostics the
  // announcer speaks, read off its identical debounced report rather than a second, independently
  // timed pass over the document. Starts at zero before the editor's first report lands.
  const issueCount = $derived(diagnosticsCounts.spelling + diagnosticsCounts.style);
  const issueLabel = $derived(
    issueCount === 0 ? 'Nothing to review' : issueCount === 1 ? '1 to review' : `${issueCount} to review`,
  );

  // The footer controls dress as what they are (the spec's rule). Each helper returns a verbatim
  // Tailwind class string: the admin CSS build's @source scan reads this file as raw text, so the
  // utilities must appear whole, never assembled from fragments.
  //
  // A segment of the bordered posture control (the mockup's .seg). The shared group border carries
  // the pick-one semantics, so a segment stays borderless; the active one tints and bolds. The
  // admin's scoped button reset (cairn-admin.css) already strips the UA border and fill.
  // shrink-0 and whitespace-nowrap hold each segment to its single-line footprint: at
  // phone widths the footer wraps whole controls onto new rows (below) rather than letting flex
  // shrink a segment until its label wraps mid-word.
  // Both footer-strip helpers below carry tracking-small-semibold on their pressed (semibold)
  // state: the E3 tracking scale keys to a piece of text's measured optical size + weight, and
  // this footer's type-meta (13px) segment/toggle labels sit in the <= 13px semibold band once
  // pressed (design arc 2026-07-15). The pressed wash and hairline itself is the shared
  // segmentTintClass grammar (segmented-control.ts); each helper composes it with its layout
  // and hover classes rather than restating the tint literally, so a future tune of the tint
  // reaches this footer too.
  function segButtonClass(pressed: boolean): string {
    return `inline-flex shrink-0 items-center gap-1 whitespace-nowrap px-2.5 py-1 type-meta font-normal ${pressed ? `${segmentTintClass(pressed)} tracking-small-semibold` : 'text-muted hover:bg-base-content/[0.06]'}`;
  }
  // A standalone writing-mode toggle (the mockup's .ftr-toggle): field-radius, transparent until hover,
  // check-and-tint when pressed. Same shrink-0/whitespace-nowrap discipline as segButtonClass.
  function ftrToggleClass(pressed: boolean): string {
    return `inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-field px-2 py-1 type-meta font-normal hover:bg-base-content/[0.06] ${pressed ? `${segmentTintClass(pressed)} tracking-small-semibold` : 'text-muted'}`;
  }
</script>

<!-- The pressed check every toggle below shows beside its label, the non-color state cue. -->
{#snippet check()}
  <svg xmlns="http://www.w3.org/2000/svg" class="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
{/snippet}

<!-- Chrome fade, the carve-out band: the footer strip leaves but stays nearby, ready to
     reappear, so it fades at quick on the admin root's default standard curve rather than
     the exit curve's one-band reduction the offset itself takes. cairn-chrome-fade's rule
     (cairn-admin.css) keys the transition and its @starting-style entrance under the
     drawer content's data-cairn-zen-used marker, so the fade plays only on the return from
     zen, never on the first paint that mounts this strip with nothing to return from. The
     departure is instant, since the strip leaves the DOM outright. -->
<div
  data-testid="cairn-editor-footer"
  class="cairn-chrome-fade flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-t border-[var(--cairn-card-border)] px-3 py-1 type-meta text-muted"
>
  <span class="flex shrink-0 items-center gap-1.5">
    <span class="tabular-nums">{wordLabel}</span>
    <!-- Visually shown but not screen-reader announced: the diagnostics-summary announcer
         already speaks this settled count in its polite live region, so exposing this
         span too would announce the same information twice (WCAG 4.1.3 speaks to exactly
         this: one designed channel per piece of status information). -->
    <span aria-hidden="true" class="opacity-50">·</span>
    <span aria-hidden="true" data-testid="cairn-issue-count">{issueLabel}</span>
  </span>
  <div class="flex flex-wrap items-center gap-x-3.5 gap-y-1.5">
    <!-- The posture pair is one bordered segmented control: the shared border carries the
         pick-one semantics, so no group label is needed (the spec considered and declined
         them). The pressed check is the non-color state cue (WCAG 1.4.1): the segments share
         weight outside the active one, so hue alone never carries the state. -->
    <div
      role="group"
      aria-label="Editing surface"
      class="bg-base-100 inline-flex shrink-0 items-center overflow-hidden rounded-field border border-[var(--cairn-card-border)]"
    >
      <button
        type="button"
        class={segButtonClass(prefs.surface === 'prose')}
        aria-pressed={prefs.surface === 'prose'}
        onclick={() => prefs.setSurface('prose')}
      >
        {#if prefs.surface === 'prose'}{@render check()}{/if}
        Prose
      </button>
      <button
        type="button"
        class="{segButtonClass(prefs.surface === 'markup')} border-l border-[var(--cairn-card-border)]"
        aria-pressed={prefs.surface === 'markup'}
        onclick={() => prefs.setSurface('markup')}
      >
        {#if prefs.surface === 'markup'}{@render check()}{/if}
        Wide
      </button>
    </div>
    <!-- Focus mode and Typewriter are standalone check-and-tint toggles, no border. This
         group also wraps its toggles onto a further row if the group's whole natural
         width still does not fit its line, so a single toggle never shrinks below its
         single-line footprint even at the narrowest supported phone width. -->
    <div class="flex shrink-0 flex-wrap items-center gap-0.5">
      <button
        type="button"
        class={ftrToggleClass(prefs.focusMode)}
        aria-pressed={prefs.focusMode}
        onclick={() => prefs.setFocusMode(!prefs.focusMode)}
      >
        {#if prefs.focusMode}{@render check()}{/if}
        Focus mode
      </button>
      <button
        type="button"
        class={ftrToggleClass(prefs.typewriter)}
        aria-pressed={prefs.typewriter}
        onclick={() => prefs.setTypewriter(!prefs.typewriter)}
      >
        {#if prefs.typewriter}{@render check()}{/if}
        Typewriter
      </button>
      <!-- Spellcheck: the markdown-aware lint underlines. Off reconfigures the lint compartment
           to empty and idles the Worker. Same check-and-tint grammar as the modes beside it.
           Absent under a mounting context's override, which owns the posture outright. -->
      {#if offersSpellcheckToggle}
      <button
        type="button"
        class={ftrToggleClass(spellcheck)}
        aria-pressed={spellcheck}
        onclick={() => prefs.setSpellcheck(!spellcheck)}
      >
        {#if spellcheck}{@render check()}{/if}
        Spellcheck
      </button>
      {/if}
      <!-- Zen enters from the footer (and Ctrl+Shift+.); it reads as a peer writing-mode
           toggle here, but once on it hides the whole footer, so the chip carries the way out. -->
      <button
        type="button"
        class={ftrToggleClass(prefs.zen)}
        aria-pressed={prefs.zen}
        onclick={() => setZen(!prefs.zen)}
      >
        {#if prefs.zen}{@render check()}{/if}
        Zen
      </button>
    </div>
  </div>
</div>
