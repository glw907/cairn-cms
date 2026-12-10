<!--
@component
The Change address modal, which the host opens through the exported open(). The author edits the address slug; on submit the ?/rename action
moves the entry and rewrites every inbound cairn link in one commit, so no internal link breaks. A
dated post keeps its date; only the slug changes. A non-routable concept (routable={false}) renames
a name rather than a URL, and its inbound edges are includes rather than links. Built on
AdminDialog, following the DeleteDialog a11y conventions.
@beta
-->
<script lang="ts">
  import CsrfField from './CsrfField.svelte';
  import AdminDialog from './AdminDialog.svelte';
  import { resetOnPageShow, whenRestored } from './page-restore.js';

  interface Props {
    /** The concept this entry belongs to, e.g. "posts". Posted with the confirm. */
    conceptId: string;
    /** The entry id within its concept. Posted with the confirm. */
    id: string;
    /**
     * The singular noun for the entry being renamed, e.g. "Post", used in the title and the
     *  "Entries that include this X" copy; mirrors DeleteDialog's doc voice.
     */
    singular: string;
    /** The current slug, prefilled into the input. */
    slug: string;
    /**
     * The entry's current full address (`/posts/hello`). With it, the dialog names the full new
     *  address as the author types; without it, the new slug alone.
     */
    address?: string | null;
    /**
     * Whether the entry has a public address. True (the default) keeps today's address copy on every
     *  existing call site. False selects the name copy: a non-routable entry has no address to
     *  change, and what repoints on rename is the includes that consume it, not links.
     */
    routable?: boolean;
    /** Called when the rename form submits, before the document navigates. The edit page uses it
     *  to stand down its leave guard while the POST is in flight. */
    onsubmitting?: () => void;
  }

  let { conceptId, id, singular, slug, address = null, routable = true, onsubmitting }: Props = $props();

  // The entry's noun, for the title and the non-routable "Entries that include this X" copy.
  const noun = $derived(singular.toLowerCase());

  let dialog = $state<ReturnType<typeof AdminDialog> | null>(null);
  let slugInput = $state<HTMLInputElement | null>(null);
  // Seeded on open() rather than from the prop at declaration, so the input prefills with the
  // current slug each time the dialog opens without capturing only the initial prop value.
  let nextSlug = $state('');
  // The full new address: the current address with its slug swapped for the typed one. A rename
  // changes only the slug, so every other part of the address (a dated post's date, the concept's
  // prefix) stays. A match that fills a whole path segment wins, searched from the end because only
  // date parts can follow the slug; a pattern that puts the slug inside a segment (`/p-:slug`)
  // falls back to the last match anywhere.
  const nextAddress = $derived.by(() => {
    const at = address ? slugAt(address, slug) : -1;
    if (!address || at < 0) return nextSlug;
    return address.slice(0, at) + nextSlug + address.slice(at + slug.length);
  });

  function slugAt(path: string, wanted: string): number {
    for (let at = path.lastIndexOf(wanted); at > 0; at = path.lastIndexOf(wanted, at - 1)) {
      const end = at + wanted.length;
      if (path[at - 1] === '/' && (end === path.length || path[end] === '/')) return at;
    }
    return path.lastIndexOf(wanted);
  }

  /** Open the dialog with a fresh prefill. The host's own control calls it. */
  export function open() {
    nextSlug = slug;
    renaming = false;
    dialog?.open();
    // Opening lands focus on the first focusable element (the header Close button), so move
    // it to the slug input the dialog exists for, and select the prefill so the author can replace
    // it in one keystroke (WCAG 2.4.3). A microtask defers past the dialog's focus handling.
    queueMicrotask(() => {
      slugInput?.focus();
      slugInput?.select();
    });
  }
  function close() {
    dialog?.close();
  }

  // Set when the form submits so a double click sends one POST. open() and a bfcache restore
  // (pageshow) clear it, so a back navigation does not leave the button dead.
  let renaming = $state(false);
  $effect(() => resetOnPageShow(() => (renaming = false), whenRestored));
</script>

<AdminDialog aria-labelledby="cairn-rename-dialog-title" backdrop bind:this={dialog}>
  <div class="modal-box">
    <div class="mb-3 flex items-center justify-between">
      <h2 id="cairn-rename-dialog-title" class="type-heading font-bold font-[family-name:var(--font-display)]">
        {routable ? `Change this ${noun}'s address` : `Rename this ${noun}`}
      </h2>
      <button type="button" class="btn btn-ghost btn-sm" aria-label="Close" onclick={close}>✕</button>
    </div>
    <!-- A full-page post on purpose. A rename ends in a 303 to the entry's new address, since the
         page's own URL names the old one, or in a fail() whose message the hosting page renders
         from its form prop, and a document load carries either one with no client code. The
         pageshow reset above exists for this navigation. -->
    <form method="POST" action="?/rename" class="flex flex-col gap-3" onsubmit={() => {
      renaming = true;
      onsubmitting?.();
    }}>
      <CsrfField />
      <input type="hidden" name="concept" value={conceptId} />
      <input type="hidden" name="id" value={id} />
      <label class="flex flex-col gap-label">
        <span class="type-body font-medium">{routable ? 'Address' : 'Name'}</span>
        <input class="input" name="slug" bind:value={nextSlug} bind:this={slugInput} autocomplete="off" />
      </label>
      <p class="type-meta text-muted">
        {#if routable}
          Links from other entries update automatically. The new address is
          <code class="type-meta break-words">{nextAddress}</code>.
        {:else}
          Entries that include this {noun} update automatically, so nothing breaks. The
          new name will be <code class="type-meta">{nextSlug}</code>.
        {/if}
      </p>
      <div class="flex justify-end gap-2">
        <button type="button" class="btn btn-sm" onclick={close}>Cancel</button>
        <button type="submit" class="btn btn-sm btn-primary" disabled={renaming}>
          {#if renaming}<span class="loading loading-spinner loading-xs" aria-hidden="true"></span> {routable ? 'Changing…' : 'Renaming…'}{:else}{routable ? 'Change address' : 'Rename'}{/if}
        </button>
      </div>
    </form>
  </div>
</AdminDialog>
