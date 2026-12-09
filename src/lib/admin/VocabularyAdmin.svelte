<!--
@component
The tag-vocabulary admin screen ("Tags"), the proving pilot of the admin idiomatic re-expression.
A near-twin of CairnTidySettings: an untrack-seeded `$state` working copy, a hidden-JSON field
posted with `<CsrfField />` to `?/vocabularySave`, and a `role="status"` live region. It curates the
site's shared tag vocabulary, the labels editors pick from when they write, and does three jobs plus
a calmer fourth:
  - ADD a tag. A typed label derives a slug `value` live (matching SAFE_TAG_VALUE); an empty,
    invalid, or colliding slug is rejected in the AA error ink and nothing is appended.
  - RENAME a tag's label. The Name input edits `label` only; the `value` slug is immutable once
    created, so a rename never rewrites an entry.
  - REMOVE a tag nothing uses. The delete control is active only for a zero-usage entry. An in-use
    entry's delete is GUARDED with `aria-disabled="true"` (never native `disabled`, which drops it
    from the tab order and kills the explanatory title) and names the count, mirroring the route's
    strict cross-branch delete gate, so the screen never offers a delete the route would reject.
  - SEED the list from tags already on entries. The `unlisted` set (in use, not in the vocabulary)
    each gets an "Add to list" control appending `{ value, label }` to the working copy.

The a11y spine is an always-present `role="status" aria-live="polite"` region that narrates the last
list mutation (add, remove, seed), a larger change than the tidy twin's fixed-row count voices.

Built natively on the frozen role interface: secondary text rides only the `text-muted` / `text-subtle`
named utilities, error text the sanctioned Tier-2 AA ink `text-[var(--cairn-error-ink)]`. No bespoke
custom surface, no `@layer components` rule, no retired muted/subtle bracket token.

The header band is `PageHeader`, its `meta`
line carrying the lede this screen already stated. The ledger below stays hand-rolled: it is an
editable grid of rename inputs and guarded deletes, not a data table, so it does not adopt
`AdminTable`; the "Your tags" count chip stays its section device, per the pass's adoption map.
@beta
-->
<script lang="ts">
  import { onMount, tick, untrack } from 'svelte';
  import { enhance } from '$app/forms';
  import CsrfField from './CsrfField.svelte';
  import CheckIcon from '@lucide/svelte/icons/check';
  import TagIcon from '@lucide/svelte/icons/tag';
  import PlusIcon from '@lucide/svelte/icons/plus';
  import Trash2Icon from '@lucide/svelte/icons/trash-2';
  import type { VocabularyData, ContentFormFailure } from '../sveltekit/content-routes.js';
  import type { VocabularyEntry } from '../nav/site-config.js';
  import { PageHeader, Tooltip, EmptyState } from '../admin-toolkit/index.js';
  import { FAILURE_NOTICE, focusOnMount, refusalSubmit } from './refusal.js';

  interface Props {
    /** The committed vocabulary, the per-value cross-branch usage count, and the unlisted seed set. */
    data: VocabularyData;
    /** The last save's result: a refused `fail()` envelope carrying the reload-and-reapply
     *  message, a rejected posted list, or the in-use delete refusal. */
    form?: ContentFormFailure | null;
  }

  let { data, form = null }: Props = $props();

  // The engine's slug shape: the derived value the route also enforces on save.
  const SAFE_TAG_VALUE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

  // The working copy of the vocabulary: every control binds to it and the save posts it. Seeded once
  // from the committed list, so the resting state IS the committed state. A fresh load remounts the
  // screen (the route key), so seeding from the initial prop is correct.
  let working = $state<VocabularyEntry[]>(untrack(() => structuredClone(data.vocabulary)));

  // The payload the save posts: the live working copy as JSON, in config order.
  const vocabularyJson = $derived(JSON.stringify(working));

  // The human label typed into the add field. A slug derives from it live, and Add appends both.
  let newLabel = $state('');

  // Derive a slug from a human label: lowercase, non-alphanumeric runs to a single hyphen, trimmed.
  // The result either matches SAFE_TAG_VALUE or is empty (an invalid label).
  function deriveSlug(label: string): string {
    return label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  // A seed candidate carries only a value; imply a display label by un-slugging it (hyphens to
  // spaces, the first letter capitalized), matching the editor's mental model of a readable name.
  function labelFromValue(value: string): string {
    const spaced = value.replace(/-/g, ' ');
    return spaced.charAt(0).toUpperCase() + spaced.slice(1);
  }

  // The live slug preview for the add field, and whether the current label is addable.
  const newSlug = $derived(deriveSlug(newLabel));
  const existingValues = $derived(new Set(working.map((e) => e.value)));
  const addError = $derived.by(() => {
    if (newLabel.trim() === '') return '';
    if (!SAFE_TAG_VALUE.test(newSlug)) return 'That name has no letters or numbers to make a tag from.';
    if (existingValues.has(newSlug)) return `A tag is already stored as “${newSlug}”.`;
    return '';
  });

  // The always-present mutation announcement. Empty at rest; an add, remove, or seed sets it. A
  // trailing zero-width marker keeps the text distinct so a repeated identical action re-announces.
  let mutation = $state('');
  let pulse = 0;
  function announce(text: string) {
    pulse += 1;
    mutation = `${text}${'​'.repeat(pulse % 2)}`;
  }

  function add() {
    const label = newLabel.trim();
    if (label === '' || !SAFE_TAG_VALUE.test(newSlug) || existingValues.has(newSlug)) return;
    working.push({ value: newSlug, label });
    announce(`Added ${label}.`);
    newLabel = '';
  }

  let newLabelEl: HTMLInputElement | undefined = $state();
  let listEl: HTMLDivElement | undefined = $state();
  async function remove(value: string) {
    if ((data.usage[value] ?? 0) > 0) return; // never delete an in-use tag (the route would reject)
    const at = working.findIndex((e) => e.value === value);
    if (at < 0) return;
    const removed = working[at];
    working = working.filter((e) => e.value !== value);
    announce(`Removed ${removed.label}.`);
    // A delete button unmounts with its row, so focus moves to the delete button of the tag that
    // took its place (the new last tag when the last one went), or to the add field when the list
    // is empty, rather than falling to the page.
    const next = working[Math.min(at, working.length - 1)];
    await tick();
    if (!next) newLabelEl?.focus();
    else listEl?.querySelector<HTMLButtonElement>(`button[data-value="${CSS.escape(next.value)}"]`)?.focus();
  }

  function seed(value: string) {
    if (existingValues.has(value)) return;
    const label = labelFromValue(value);
    working.push({ value, label });
    announce(`Seeded ${label}.`);
  }

  // The seed candidates still absent from the working copy (a seeded one leaves the section).
  const seedCandidates = $derived(data.unlisted.filter((u) => !existingValues.has(u.value)));

  // The card recipe shared by the add and list cards.
  const cardClass = 'card-shell card-shadow';

  // Raised from submit until the result lands. Save then reads aria-disabled rather than the native
  // attribute, which would drop its focus to the page, and refusalSubmit cancels a second press.
  let saving = $state(false);
  // The notice for a request that failed outright (no refusal came back to show). A fresh object
  // per failure keys the alert below, so a repeat failure takes focus again.
  let notice = $state<{ text: string } | null>(null);
  // WATCH: no refreshAllOnFailure here. A refusal must keep `data.version` as loaded, so a stale
  // save keeps refusing until a reload; refreshing on failure would post the new version under the
  // old edits and overwrite the other change.
  const submitSave = refusalSubmit({
    isPending: () => saving,
    setPending: (pending) => (saving = pending),
    onResult: (result) => {
      notice = result.type === 'error' ? { text: FAILURE_NOTICE } : null;
    },
  });
  // A refusal the server sent back, or the notice for a request that failed outright. The save
  // answers in place, so the working copy survives it.
  const lifecycleError = $derived(notice?.text ?? form?.error ?? '');

  // The saved message for the sr-only status region. It fills only after mount, so it is a mutation
  // an assistive technology voices, and it clears when a same-route navigation drops the flag.
  let mounted = $state(false);
  onMount(() => {
    mounted = true;
  });
  const savedAnnouncement = $derived(mounted && data.saved ? 'Tags saved.' : '');
</script>

<div class="mx-auto max-w-3xl px-2 py-2">
  <PageHeader
    eyebrow="Settings"
    title="Tags"
    meta="A tag groups related entries. This list is shared across the site, so every editor picks from the same names. Add one, rename it, or remove a tag nothing uses."
  />

  <!-- A refusal answers in place, so it takes focus on mount; the key remounts it for each fresh
       result. -->
  {#key notice ?? form}
    {#if lifecycleError}
      <div class="alert alert-error mt-3 type-body" tabindex="-1" use:focusOnMount>{lifecycleError}</div>
    {/if}
  {/key}
  <!-- A save that goes through redirects into a document load, so the page loads with `data.saved` already true
       and the visible alert arrives server-rendered; an alert present at parse is not announced.
       The sr-only region is empty in the server HTML and filled after hydration, so its text is
       a real mutation the screen reader can voice. -->
  {#if data.saved}
    <div class="alert alert-success mt-3 type-body">Tags saved.</div>
  {/if}
  <div role="status" class="sr-only">{savedAnnouncement}</div>

  <!-- THE MUTATION ANNOUNCEMENT, always present so assistive tech re-announces every add, remove, and
       seed. Empty at rest, where it takes no height and no margin, so the add card sits where it
       would with no status line at all. -->
  <div
    role="status"
    aria-live="polite"
    data-testid="vocab-mutation-live"
    class="flex items-center gap-1.5 type-meta text-muted {mutation.trim() ? 'mt-3' : ''}"
  >
    {#if mutation.trim()}
      <CheckIcon class="size-3.5 flex-none cairn-text-success" aria-hidden="true" />
      <span>{mutation}</span>
    {/if}
  </div>

  <!-- THE ADD CARD: a human label, a live slug preview, the primary Add control. -->
  <section class="mt-5 {cardClass} p-4">
    <label for="cairn-vocab-new-label" class="type-subtitle font-semibold">Add a tag</label>
    <div class="mt-2.5 flex flex-wrap items-start gap-2.5">
      <input
        id="cairn-vocab-new-label"
        bind:this={newLabelEl}
        name="new-label"
        type="text"
        autocomplete="off"
        placeholder="Snow report"
        bind:value={newLabel}
        onkeydown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            add();
          }
        }}
        class="input input-sm min-w-0 flex-1"
        aria-describedby="cairn-vocab-new-help"
        aria-invalid={addError ? 'true' : undefined}
      />
      <!-- Outline, not filled: the page's one accent fill is the footer's Save, the action that
           actually persists the working list (the admin design system's one-filled-action
           rule, "the ink story"). Add stays the accent hue so it still reads as the card's primary
           control, just not a second competing fill. -->
      <button type="button" class="btn btn-outline btn-primary btn-sm flex-none" onclick={add}>
        <PlusIcon class="size-4" aria-hidden="true" />Add tag
      </button>
    </div>
    <div id="cairn-vocab-new-help" class="mt-2 type-meta leading-relaxed">
      {#if addError}
        <span role="alert" class="text-[var(--cairn-error-ink)]">{addError}</span>
      {:else if newSlug}
        <span class="text-muted"
          >Stored as
          <code class="rounded-selector bg-[var(--cairn-code-chip)] px-1 font-mono">{newSlug}</code>
          &middot; editors see the name, entries keep the stored form</span
        >
      {:else}
        <span class="text-muted">Editors see the name; entries keep a short stored form.</span>
      {/if}
    </div>
  </section>

  <!-- THE LIST: a count chip and a ledger of Name (rename), Stored as (immutable slug), In use
       (count), and a trailing delete. -->
  {#if working.length === 0}
    <!-- The wrapper caps the empty state's height. Its full-page default would push the seed
         section and Save below the fold, and the add card above already carries the screen. -->
    <div class="vocab-empty">
      <EmptyState
        heading="No tags yet"
        headingLevel="h2"
        message={seedCandidates.length
          ? 'Add your first tag above, or seed from tags already on your entries.'
          : 'Add your first tag above, and every editor can pick it.'}
      />
    </div>
  {:else}
    <section class="mt-5">
      <div class="mb-2.5 flex items-center gap-2 px-0.5">
        <h2 class="flex items-center gap-2 type-heading font-bold font-[family-name:var(--font-display)]">
          Your tags
          <span
            class="rounded-selector bg-base-content/[0.06] px-2 py-0.5 type-meta font-semibold tabular-nums text-muted"
            >{working.length}</span
          >
        </h2>
      </div>
      <div class="overflow-hidden {cardClass}" bind:this={listEl}>
        <!-- Below sm the ledger stacks (each row's slug and count move under its input), so the
             header keeps only Name; the meta line labels itself. At sm+ the four-track grid and
             its full header return. -->
        <div
          class="grid grid-cols-[1fr_auto] gap-x-4 border-b border-[var(--cairn-card-border)] px-4 py-2 type-label font-semibold uppercase tracking-[0.08em] text-muted sm:grid-cols-[1fr_auto_auto_auto]"
        >
          <span>Name</span>
          <span class="hidden sm:block">Stored as</span>
          <span class="hidden sm:block">In use</span>
          <span class="sr-only">Remove</span>
        </div>
        {#each working as entry, i (entry.value)}
          {@const count = data.usage[entry.value] ?? 0}
          <div
            class="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-0.5 px-4 py-2.5 sm:grid-cols-[1fr_auto_auto_auto] {i > 0
              ? 'border-t border-[var(--cairn-card-border)]'
              : ''}"
          >
            <input
              aria-label="Tag name ({entry.value})"
              type="text"
              bind:value={entry.label}
              class="input input-sm col-start-1 row-start-1 min-w-0"
            />
            <!-- The stacked row's meta line, below sm only: the slug and count sit under the
                 input, indented to the typed text (pl-3 matches input-sm's text inset). -->
            <div class="col-start-1 row-start-2 flex items-baseline gap-1.5 pl-3 type-meta sm:hidden">
              <code class="whitespace-nowrap font-mono text-muted">{entry.value}</code>
              <span aria-hidden="true" class="text-muted">·</span>
              {#if count > 0}
                <span class="whitespace-nowrap tabular-nums text-subtle">{count} {count === 1 ? 'entry' : 'entries'}</span>
              {:else}
                <span class="whitespace-nowrap text-subtle">Unused</span>
              {/if}
            </div>
            <code class="hidden max-w-[16rem] truncate font-mono type-meta text-muted sm:block" title={entry.value}>{entry.value}</code>
            {#if count > 0}
              <span class="hidden whitespace-nowrap type-meta tabular-nums text-subtle sm:inline"
                >{count} {count === 1 ? 'entry' : 'entries'}</span
              >
            {:else}
              <span class="hidden whitespace-nowrap type-meta text-subtle sm:inline">Unused</span>
            {/if}
            {#if count > 0}
              <!-- GUARDED delete: aria-disabled, never native disabled, with a stateful name and
                   a Tooltip naming the count, so a keyboard/AT editor learns the tag is in use. -->
              <Tooltip text="Used on {count} {count === 1 ? 'entry' : 'entries'}. Remove it from those entries first.">
                <button
                  type="button"
                  data-value={entry.value}
                  aria-disabled="true"
                  aria-label="Cannot remove {entry.label}. Used on {count} {count === 1
                    ? 'entry'
                    : 'entries'}. Remove it from those entries first."
                  onclick={() => remove(entry.value)}
                  class="col-start-2 row-start-1 row-span-2 inline-flex h-8 w-8 flex-none items-center justify-center self-center rounded-field text-subtle opacity-50 sm:col-start-4 sm:row-span-1"
                >
                  <Trash2Icon class="size-4" aria-hidden="true" />
                </button>
              </Tooltip>
            {:else}
              <Tooltip text="Remove {entry.label}">
                <button
                  type="button"
                  data-value={entry.value}
                  aria-label="Remove {entry.label}"
                  onclick={() => remove(entry.value)}
                  class="col-start-2 row-start-1 row-span-2 inline-flex h-8 w-8 flex-none items-center justify-center self-center rounded-field text-error hover:bg-error/10 sm:col-start-4 sm:row-span-1"
                >
                  <Trash2Icon class="size-4" aria-hidden="true" />
                </button>
              </Tooltip>
            {/if}
          </div>
        {/each}
      </div>
    </section>
  {/if}

  <!-- THE SEED SECTION: tags in use but not in the list, each with an Add-to-list control. Rendered
       only when there is a real candidate. A UX affordance, not a safety gate. -->
  {#if seedCandidates.length > 0}
    <section class="mt-5">
      <div class="mb-2.5 px-0.5">
        <h2 class="type-heading font-bold font-[family-name:var(--font-display)]">Already on your entries</h2>
        <p class="mt-1 max-w-prose type-meta leading-relaxed text-muted">
          These tags are in use but not in your list yet. Add the ones you want editors to keep
          picking.
        </p>
      </div>
      <div class="overflow-hidden rounded-box border border-dashed border-[var(--cairn-card-border)] bg-base-100">
        {#each seedCandidates as candidate, i (candidate.value)}
          <div
            class="flex items-center gap-3 px-4 py-2.5 {i > 0
              ? 'border-t border-[var(--cairn-card-border)]'
              : ''}"
          >
            <TagIcon class="size-4 flex-none text-subtle" aria-hidden="true" />
            <!-- The tag keeps to one line: a stored form never breaks at its hyphen, and one too
                 long for the row ends in an ellipsis with its full form in the title. -->
            <div class="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2">
              <code class="max-w-full truncate font-mono type-subtitle" title={candidate.value}>{candidate.value}</code>
              <span class="whitespace-nowrap type-meta tabular-nums text-subtle"
                >{candidate.count} {candidate.count === 1 ? 'entry' : 'entries'}</span
              >
            </div>
            <button
              type="button"
              data-seed={candidate.value}
              class="btn btn-xs btn-ghost flex-none"
              aria-label="Add to list, {labelFromValue(candidate.value)}"
              onclick={() => seed(candidate.value)}
            >
              <PlusIcon class="size-3.5" aria-hidden="true" />Add to list
            </button>
          </div>
        {/each}
      </div>
    </section>
  {/if}

  <!-- THE SAVE FOOTER: the hidden-JSON post with the CSRF field, plus a one-line reassurance. -->
  <form method="POST" action="?/vocabularySave" class="mt-6 flex items-center gap-3 pt-4" use:enhance={submitSave}>
    <CsrfField />
    <input type="hidden" name="vocabulary" value={vocabularyJson} />
    <input type="hidden" name="version" value={data.version} />
    <span class="flex min-w-0 flex-1 items-center gap-1.5 type-meta leading-snug text-muted">
      Saving commits your tag list to the site config, so every editor shares it.
    </span>
    {#if working.length > 0 || data.vocabulary.length > 0}
      <button type="submit" class="btn btn-primary btn-sm" aria-disabled={saving || undefined} aria-busy={saving}>
        {#if saving}<span class="loading loading-spinner loading-xs" aria-hidden="true"></span> Saving…{:else}Save changes{/if}
      </button>
    {/if}
  </form>
</div>

<style>
  /* EmptyState's root holds a full-page minimum height and generous padding. Here the add card
     already fills the screen's top, so the wrapper trims both and the seed section and Save stay
     in view. */
  .vocab-empty > :global(div) {
    min-height: 0;
    padding-block: 1.5rem;
  }

  /* The empty state's h2 keeps the size and spacing its paragraph had, so the heading level
     changes the semantics and leaves the browser's default heading size and margins out. */
  .vocab-empty :global(h2) {
    margin: 0;
    font-size: inherit;
  }
</style>
