<!--
@component
The edit screen's details slide-over: a fixed panel below the band holding the frontmatter
groups behind a Details eyebrow and a close button. The groups are the Details fields, the
Visibility group's Hidden toggle, the Address (or Name) group with its rename trigger, the share
link, and, on a fragment, where it is included.

EditPage renders this inside its edit form, so the uncontrolled fields submit with the save, and
owns the open state and the focus round trip: `hidden` when closed takes the panel out of the
accessibility tree and the tab order while its display:none fields still post.
-->
<script lang="ts">
  import DetailsPanel from './DetailsPanel.svelte';
  import ShareLinkPanel from './ShareLinkPanel.svelte';
  import { FRAGMENTS_CONCEPT_ID } from '../content/concepts.js';
  import type { NamedField } from '../content/types.js';
  import type { MediaEntry } from '../media/manifest.js';
  import type { MediaLibraryEntry } from '../media/library-entry.js';
  import type { IconSet } from '../render/glyph.js';
  import type { EditData } from '../sveltekit/content-routes.js';
  import type { CsrfToken } from './client-action.js';

  interface Props {
    /** The edit load's data: the entry's identity, frontmatter, address, and inbound links. */
    data: Pick<
      EditData,
      'conceptId' | 'id' | 'frontmatter' | 'linkTargets' | 'orphanTags' | 'routable' | 'slug' | 'inboundLinks'
    >;
    /** Whether the panel shows. Closed, it stays mounted and hidden so its fields still post. */
    open: boolean;
    /** The Details group's fields: `data.fields` minus the title and draft fields. */
    fields: NamedField[];
    /** Whether the concept declares a draft boolean, which renders the Visibility group. */
    hasDraft: boolean;
    /** The merged committed-plus-uploaded media library, keyed by content hash. */
    mediaLibrary: Record<string, MediaLibraryEntry>;
    /** The site's icon set, for the icon fields. Absent when the site ships none. */
    icons?: IconSet;
    /** The CSRF token getter the share link's request carries. */
    csrf: CsrfToken;
    /** Mark the edit form dirty after a field the form's input event cannot see changes. */
    markFieldsDirty: () => void;
    /** Called with the server-owned record on a successful hero upload. */
    onuploaded: (record: MediaEntry) => void;
    /** Called when a hero's needs-alt status changes, keyed by the prefixed field name. */
    onheroneedsalt: (name: string, needsAlt: boolean) => void;
    /** Open the rename dialog from the Address group's trigger. */
    onrename: () => void;
    /** Close the panel from its close button. */
    onclose: () => void;
  }

  let {
    data,
    open,
    fields,
    hasDraft,
    mediaLibrary,
    icons,
    csrf,
    markFieldsDirty,
    onuploaded,
    onheroneedsalt,
    onrename,
    onclose,
  }: Props = $props();

  let closeButton = $state<HTMLButtonElement | null>(null);
  let detailsPanel = $state<DetailsPanel | null>(null);

  /** Moves focus to the close button. The panel must already show, since a hidden element cannot
   *  take focus. */
  export function focusClose(): void {
    closeButton?.focus();
  }

  /** Focuses the named hero field's alt input, the needs-alt notice's jump. The panel must
   *  already show. */
  export function focusHeroAlt(name: string): void {
    detailsPanel?.focusHeroAlt(name);
  }

  // The eyebrow legend each group opens with, one class string for all of them.
  const eyebrowClass = 'mb-2 type-label font-semibold uppercase tracking-[0.08em] text-muted';
</script>

<!-- role="region" with aria-label names the panel for assistive tech; focus moves to the close
     button on open and back to the trigger on close (the region-with-focus-management pattern).
     Its top offset follows the band: top-16 at sm and up, max-sm:top-12 below sm, matching the
     desk route's 48px band (the edit screen is always a desk route, so the narrower offset
     applies unconditionally). -->
<aside
  role="region"
  aria-label="Entry details"
  hidden={!open}
  class="fixed right-0 top-16 max-sm:top-12 bottom-0 z-30 w-[19rem] overflow-y-auto border-l border-[var(--cairn-card-border)] bg-base-100 p-4 max-sm:pb-24 shadow-[var(--cairn-shadow)]"
>
  <!-- The panel header: the Details eyebrow and the close button. The eyebrow is a plain span
       (not a legend), so the group legends below still read as the only sidebar legends. -->
  <div class="mb-3.5 flex items-center justify-between">
    <span class="type-label font-semibold uppercase tracking-[0.08em] text-muted">Details</span>
    <button
      bind:this={closeButton}
      type="button"
      class="btn btn-ghost btn-xs btn-square max-sm:min-h-11 max-sm:min-w-11"
      aria-label="Close details"
      onclick={onclose}
    >
      <svg xmlns="http://www.w3.org/2000/svg" class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
    </button>
  </div>
  <!-- Each group is its fieldset so its eyebrow is a real legend that screen readers announce
       with the fields it holds. -->
  <div class="flex flex-col gap-section">
    <DetailsPanel
      bind:this={detailsPanel}
      {fields}
      frontmatter={data.frontmatter}
      targets={data.linkTargets}
      {markFieldsDirty}
      {mediaLibrary}
      conceptId={data.conceptId}
      id={data.id}
      {onuploaded}
      {onheroneedsalt}
      {icons}
      orphanTags={data.orphanTags}
    />
    {#if hasDraft}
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
          onclick={onrename}
        >
          {data.routable ? 'Change address' : 'Rename'}
        </button>
      </div>
    </fieldset>
    <ShareLinkPanel conceptId={data.conceptId} entryId={data.id} {csrf} />
    {#if data.conceptId === FRAGMENTS_CONCEPT_ID}
      <!-- The where-used surface: a fragment's edit screen names its consumers, the same
           data.inboundLinks the delete guard blocks on, so an author sees the blast radius before
           publishing rather than only when a delete refuses. Read-only, no new colors or badges,
           following the group idiom above. -->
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
