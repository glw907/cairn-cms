<!--
@component
A visual icon choice over the site's IconSet. The choices form a radiogroup; each glyph is a radio
button carrying aria-checked, and the selected one carries the neutral selected wash (weight and
border, not hue, per the admin's emphasis ladder) for the visible state. When the
field is optional, a None radio clears the value. A roving tabindex keeps a single tab stop and arrow
keys move the selection, the standard radiogroup keyboard model. The glyph renders inline from the
IconSet path data, matching the renderer's 256-unit viewBox.
-->
<script lang="ts">
  import { afterRender } from '../admin-toolkit/after-render.js';
  import type { IconSet } from '../render/glyph.js';

  interface Props {
    /** The site's glyph name to SVG path-data map. */
    icons: IconSet;
    /** The currently selected glyph name, or '' for none. */
    value: string;
    /** When false, a None choice is offered. */
    required: boolean;
    /** Called with the new glyph name (or '' for none). */
    onChange: (name: string) => void;
    /** The group's accessible name, threaded from the field label. Defaults to Icon. */
    label?: string;
    /** The id of a describing element (a field hint), for the radiogroup's `aria-describedby`. */
    describedby?: string;
  }

  let { icons, value, required, onChange, label = 'Icon', describedby }: Props = $props();

  // The radiogroup container, used to move focus with the selection per the ARIA radiogroup pattern.
  let group: HTMLDivElement;

  const names = $derived(Object.keys(icons));
  // The selectable keys in DOM order: the optional None choice ('') first, then each glyph name.
  // Arrow-key navigation walks this list, and the roving tabindex marks the selected key (or the
  // first key when nothing is selected) as the single tab stop.
  const choices = $derived(required ? names : ['', ...names]);
  const tabStop = $derived(choices.includes(value) ? value : choices[0]);

  function move(delta: number): void {
    // Navigate relative to the focused element (the current tab stop), not the bound value. In a
    // required group with no value, tabStop is the first radio while value is '', so a value-based
    // origin would skip the first step.
    const from = Math.max(0, choices.indexOf(tabStop));
    const next = (from + delta + choices.length) % choices.length;
    onChange(choices[next]);
    // The roving tabindex updates reactively, so wait for the DOM then move focus onto the new tab
    // stop. The keydown handler runs only when focus is already inside the group, so this never
    // steals focus on mount.
    void afterRender(() => {
      const target = group?.querySelector<HTMLElement>('[tabindex="0"]');
      target?.focus();
    });
  }

  function onKeydown(e: KeyboardEvent): void {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      move(1);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      move(-1);
    }
  }
</script>

<div class="flex flex-wrap gap-2" role="radiogroup" aria-label={label} aria-required={required ? 'true' : undefined} aria-describedby={describedby} bind:this={group}>
  {#if !required}
    <button
      type="button"
      class="btn btn-sm {value === '' ? 'border-base-content/25 bg-base-content/[0.07] font-semibold' : ''}"
      role="radio"
      aria-checked={value === ''}
      aria-label="None"
      tabindex={tabStop === '' ? 0 : -1}
      onkeydown={onKeydown}
      onclick={() => onChange('')}
    >None</button>
  {/if}
  {#each names as name (name)}
    <button
      type="button"
      class="btn btn-sm gap-1 {value === name ? 'border-base-content/25 bg-base-content/[0.07] font-semibold' : ''}"
      role="radio"
      aria-checked={value === name}
      aria-label={name}
      tabindex={tabStop === name ? 0 : -1}
      onkeydown={onKeydown}
      onclick={() => onChange(name)}
    >
      <svg class="cairn-glyph" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true" width="16" height="16">
        <path d={icons[name]} />
      </svg>
      <span class="type-label">{name}</span>
    </button>
  {/each}
</div>

<style>
  /* cairn-glyph is the public render pipeline's class (src/lib/render/glyph.ts), reused here so
     the admin preview matches the exact class the embed-card glyph ships with on a public page.
     The glyph's fill rides currentColor from the surrounding markup; its real "home" is
     deliberately outside the admin sheet, since public render output stays design-agnostic. The
     rule carries only an inert custom property, never read anywhere, since an empty ruleset
     fails svelte-check's lint. */
  .cairn-glyph {
    --cairn-naming-hook: true;
  }
</style>
