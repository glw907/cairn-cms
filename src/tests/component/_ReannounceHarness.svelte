<!-- @component
Mounts the shared re-announce counter over a source and a message the test swaps by rerender, and
renders its text in a live region the test reads.
-->
<script lang="ts">
  import { createReannounce } from '../../lib/admin/reannounce.svelte.js';

  interface Props {
    /** The object the message arrives on; a new object is a fresh arrival. */
    source: unknown;
    /** The message to announce, or empty for none. */
    message: string;
  }

  let { source, message }: Props = $props();
  const live = createReannounce({ getSource: () => source, getMessage: () => message });
</script>

<div data-testid="region" aria-live="polite">{live.text}</div>
<button type="button" onclick={() => live.bump()}>Bump</button>
