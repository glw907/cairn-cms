<!--
@component
The "Link to page" picker. It wraps EntryPicker, the shared search + concept-grouped target list, and
turns the chosen target into an inline cairn: internal link through the editor's EditorApi.insertLink
seam. EntryPicker owns the list and search; this component owns the cairn-token meaning, and the host's toolbar button opens it.
The plain-URL link is the toolbar's Web link dialog; this is for an internal target.
-->
<script lang="ts">
  import type { LinkTarget } from '../content/manifest.js';
  import { formatCairnToken } from '../content/links.js';
  import EntryPicker from './EntryPicker.svelte';

  interface Props {
    /** The site's link targets, from the committed manifest (editLoad ships them). */
    linkTargets: LinkTarget[];
    /** Insert an inline cairn link at the editor cursor. */
    insert: (href: string, title: string) => void;
  }

  let { linkTargets, insert }: Props = $props();

  // The headless picker; this component drives it so it can carry the cairn-token meaning, while
  // EntryPicker stays ignorant of it.
  let picker = $state<{ open: () => void } | null>(null);

  /** Open the picker; the host's own control calls it. */
  export function open() {
    picker?.open();
  }
  function choose(target: LinkTarget) {
    insert(formatCairnToken(target), target.title);
  }
</script>

<EntryPicker bind:this={picker} targets={linkTargets} {choose} />
