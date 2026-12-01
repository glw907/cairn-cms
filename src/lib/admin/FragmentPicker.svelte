<!--
@component
The "Include a fragment" picker. It wraps EntryPicker, the shared search + target list, and turns
the chosen target into the exact `::include{fragment="<id>"}` directive text through the editor's
generic insertAtCursor seam. EntryPicker owns the list and search; this component owns the
directive-text meaning, and the host's toolbar button opens it. Each FragmentTarget projects into the LinkTarget shape
EntryPicker expects: the permalink is empty because a fragment is included, never linked to, and
draft is false because draft carries no meaning on a non-routable concept, which has no page to
withhold. A null fragmentTargets (nothing here can include one) mounts no dialog at all.
-->
<script lang="ts">
  import type { FragmentTarget } from '../sveltekit/content-routes-entry-read.js';
  import type { LinkTarget } from '../content/manifest.js';
  import { FRAGMENTS_CONCEPT_ID } from '../content/concepts.js';
  import EntryPicker from './EntryPicker.svelte';

  interface Props {
    /** The site's published fragments, from `EditData.fragmentTargets`. Null mounts no dialog, and
     *  covers both a site with no fragments concept and a fragment's edit screen; an empty array shows the honest empty state. */
    fragmentTargets: FragmentTarget[] | null;
    /** Insert the directive text at the editor cursor (the generic insertAtCursor seam). */
    insert: (text: string) => void;
  }

  let { fragmentTargets, insert }: Props = $props();

  const targets: LinkTarget[] = $derived(
    (fragmentTargets ?? []).map((f) => ({
      concept: FRAGMENTS_CONCEPT_ID,
      id: f.id,
      title: f.title,
      permalink: '',
      draft: false,
    })),
  );

  // The headless picker; this component drives it so it can carry the include-directive meaning,
  // while EntryPicker stays ignorant of it.
  let picker = $state<{ open: () => void } | null>(null);

  /** Open the picker; the host's own control calls it. */
  export function open() {
    picker?.open();
  }
  function choose(target: LinkTarget) {
    insert(`::include{fragment="${target.id}"}`);
  }
</script>

{#if fragmentTargets !== null}
  <EntryPicker
    bind:this={picker}
    {targets}
    {choose}
    heading="Include a fragment"
    searchLabel="Search fragments"
    emptyText="No fragments published yet. Create one on the Fragments screen and publish it, then include it here."
  />
{/if}
