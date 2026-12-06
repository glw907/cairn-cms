<!--
@component
Test-only host for ComponentForm that binds its `values` out and prints the title slot and the
tone attribute it holds, the way ComponentInsertDialog reads them for its preview.
-->
<script lang="ts">
  import ComponentForm from '../../lib/admin/ComponentForm.svelte';
  import type { BlockDef, ComponentValues } from '../../lib/render/registry.js';

  interface Props {
    /** The block the form fills. */
    def: BlockDef;
  }

  let { def }: Props = $props();
  let values = $state<ComponentValues | undefined>(undefined);
</script>

<ComponentForm {def} onInsert={() => {}} bind:values />
<output data-testid="host-title">{values ? String(values.slots.title ?? '') : 'unset'}</output>
<output data-testid="host-tone">{values ? String(values.attributes.tone ?? '') : 'unset'}</output>
