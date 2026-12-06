<!--
@component
Test harness: mounts EditPage under the same `{#key}` CairnAdmin wraps it in, joined to a stand-in
topbar band the way `_EditPageDesk.svelte` joins it. A rerender with a new `data.id` or
`data.conceptId` remounts the edit screen, which is how a hop between entries reaches it in the
running admin. A rerender that keeps both rebinds the props on the same instance.
-->
<script lang="ts">
  import type { ComponentProps } from 'svelte';
  import { provideTopbar, type TopbarHolder } from '../../lib/admin/topbar-context.js';
  import EditPage from '../../lib/admin/EditPage.svelte';

  let props: ComponentProps<typeof EditPage> = $props();

  let holder = $state<TopbarHolder>({
    desk: null,
    zen: false,
    theme: 'cairn-admin',
    toggleTheme: () => {
      holder.theme = holder.theme === 'cairn-admin' ? 'cairn-admin-dark' : 'cairn-admin';
    },
  });
  provideTopbar(holder);
</script>

{#if !holder.zen}
  <div data-testid="cairn-band" class="navbar bg-base-100 border-b border-[var(--cairn-card-border)] h-16 min-h-16 gap-2 px-4 py-0">
    {@render holder.desk?.()}
  </div>
{/if}
<main>
  {#key props.data.conceptId + '/' + props.data.id}
    <EditPage {...props} />
  {/key}
</main>
