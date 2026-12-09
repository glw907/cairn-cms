<!--
@component
The navigation tree editor. It edits a flat working copy of the menu (each row carries an
explicit depth) and posts the whole tree as JSON to the save action. Vertical order comes from
svelte-sortable-list (mouse, and keyboard with Space to lift, arrows to move, Space to drop);
depth comes from the Indent and Outdent buttons, capped at the menu's maxDepth. The engine
validates on save.

The header band is `PageHeader`, its
title the load's menu label: the declared label, or a one-menu site's navLayout relabel. The saved
message and the list's label name the menu the same way.
@beta
-->
<script lang="ts">
  import { onMount, tick, untrack } from 'svelte';
  import { enhance } from '$app/forms';
  import CsrfField from './CsrfField.svelte';
  import { SortableList, sortItems } from '@rodrigodagostino/svelte-sortable-list';
  import type { SortableList as SortableListNS } from '@rodrigodagostino/svelte-sortable-list';
  import '@rodrigodagostino/svelte-sortable-list/styles.css';
  import type { NavData } from '../sveltekit/nav-routes.js';
  import type { NavNode } from '../nav/site-config.js';
  import type { ContentFormFailure } from '../sveltekit/content-routes.js';
  import { PageHeader, EmptyState } from '../admin-toolkit/index.js';
  import { FAILURE_NOTICE, focusOnMount, refusalSubmit } from './refusal.js';

  interface Props {
    /** The nav load's data: the menu meta, the current tree, page options, and flags. */
    data: NavData;
    /** The last save's result: a refused `fail()` envelope carrying the reload-and-reapply
     *  message or a rejected tree. */
    form?: ContentFormFailure | null;
  }

  let { data, form = null }: Props = $props();

  // The saved message for the sr-only status region. A save redirects into a full document load, so
  // the visible alert is present at parse and not announced; the region fills only after mount, a
  // mutation an assistive technology voices.
  let mounted = $state(false);
  onMount(() => {
    mounted = true;
  });
  // A label's final period would read "Links. saved.", so the sentence built on it drops it.
  const label = $derived(data.menu.label.replace(/\.$/, ''));
  const savedText = $derived(`${label} saved.`);
  // A label that already ends in "items" names the list as it stands, so the list label adds
  // nothing, and "Menu items" never reads "Menu items items".
  const listLabel = $derived(/\bitems$/i.test(label) ? label : `${label} items`);
  const savedAnnouncement = $derived(mounted && data.saved ? savedText : '');

  // A flat, ordered working model is simpler to reorder than a recursive one: each row carries an
  // explicit depth, and the nested tree is rebuilt from order plus depth only at submit time.
  interface Row {
    id: string;
    depth: number;
    label: string;
    url: string;
  }

  let nextId = 1;
  function flatten(nodes: NavNode[], depth: number, out: Row[]): Row[] {
    for (const n of nodes) {
      out.push({ id: `row-${nextId++}`, depth, label: n.label, url: n.url ?? '' });
      if (n.children?.length) flatten(n.children, depth + 1, out);
    }
    return out;
  }

  // untrack here is not for runtime behavior -- $state runs its initializer once regardless.
  // It suppresses the Svelte compiler warning that `data` (a prop) is referenced outside a
  // reactive context. The form submits through `use:enhance`, so a refused save answers in place
  // and `rows` keeps the working (drag-reordered, edited) tree. Only a save that goes through
  // loads a fresh document, and `rows` then reseeds from `data.tree`. Moving to another menu
  // remounts this component, because CairnAdmin keys it by the menu name.
  let rows = $state<Row[]>(untrack(() => flatten(data.tree, 0, [])));
  // depth is 0-based internally; maxDepth in the config is 1-based (1 = flat, 2 = one nesting level)
  const maxDepthIndex = $derived(data.menu.maxDepth - 1);

  // Rebuild the nested tree from the flat rows by depth, then serialize for the hidden field.
  function toTree(list: Row[]): NavNode[] {
    const root: NavNode[] = [];
    const stack: { depth: number; node: NavNode }[] = [];
    for (const r of list) {
      const node: NavNode = { label: r.label.trim() };
      if (r.url.trim()) node.url = r.url.trim();
      while (stack.length && stack[stack.length - 1].depth >= r.depth) stack.pop();
      if (stack.length) (stack[stack.length - 1].node.children ??= []).push(node);
      else root.push(node);
      stack.push({ depth: r.depth, node });
    }
    return root;
  }

  const treeJson = $derived(JSON.stringify(toTree(rows)));

  let formEl: HTMLFormElement | undefined = $state();

  async function addRow() {
    const first = rows.length === 0;
    rows = [...rows, { id: `row-${nextId++}`, depth: 0, label: 'New item', url: '' }];
    // The empty state's action unmounts with the click, taking focus with it, so the first row's
    // label input receives it.
    if (first) {
      await tick();
      formEl?.querySelector<HTMLInputElement>('input[aria-label="Label"]')?.focus();
    }
  }
  let emptyAddEl: HTMLButtonElement | undefined = $state();
  async function removeRow(id: string) {
    const at = rows.findIndex((r) => r.id === id);
    if (at < 0) return;
    rows = rows.filter((r) => r.id !== id);
    // A remove button unmounts with its row, so focus moves to the remove button of the row that
    // took its place (the new last row when the last one went), or to the empty state's add
    // control when no row is left, rather than falling to the page. The row is found by its id,
    // since a removed item can linger in the list while it leaves.
    const next = rows[Math.min(at, rows.length - 1)];
    await tick();
    if (!next) emptyAddEl?.focus();
    else formEl?.querySelector<HTMLButtonElement>(`button[data-remove="${next.id}"]`)?.focus();
  }
  function indent(i: number) {
    // A row may nest at most one level deeper than the row above it, and never past the cap.
    if (i === 0) return;
    const ceiling = Math.min(rows[i - 1].depth + 1, maxDepthIndex);
    if (rows[i].depth < ceiling) rows[i].depth += 1;
  }
  function outdent(i: number) {
    if (rows[i].depth > 0) rows[i].depth -= 1;
  }

  function handleDragEnd(e: SortableListNS.RootEvents['ondragend']) {
    const { draggedItemIndex, targetItemIndex, isCanceled } = e;
    if (!isCanceled && typeof targetItemIndex === 'number' && draggedItemIndex !== targetItemIndex) {
      rows = sortItems(rows, draggedItemIndex, targetItemIndex);
    }
  }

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
  // A refusal the server sent back, or the notice for a request that failed outright.
  const lifecycleError = $derived(notice?.text ?? form?.error ?? '');
</script>

<PageHeader eyebrow="Settings" title={data.menu.label} />

<!-- The status region is mounted unconditionally and empty until hydration (WCAG 4.1.3): a region
     conditionally mounted with its first content is not reliably observed by assistive tech. The
     visible alert carries no role, so it is not announced a second time. A refusal answers in
     place, so it takes focus on mount; the key remounts it for each fresh result. -->
<div role="status" class="sr-only">{savedAnnouncement}</div>
{#if data.saved}
  <div class="alert alert-success mb-4 type-body">{savedText}</div>
{/if}
{#key notice ?? form}
  {#if lifecycleError}
    <div class="alert alert-error mb-4 type-body" tabindex="-1" use:focusOnMount>{lifecycleError}</div>
  {/if}
{/key}

{#snippet emptyAction()}
  <button type="button" class="btn btn-primary btn-sm" bind:this={emptyAddEl} onclick={addRow}>Add item</button>
{/snippet}

<form method="POST" action="?/save" bind:this={formEl} use:enhance={submitSave}>
  <CsrfField />
  <input type="hidden" name="tree" value={treeJson} />
  <input type="hidden" name="version" value={data.version} />

  {#if rows.length === 0}
    <EmptyState
      heading="No menu items yet"
      message="Add your first item and it will show up in your site’s menu."
      action={emptyAction}
    />
  {:else}
    <div class="mb-2">
      <button type="button" class="btn btn-sm" onclick={addRow}>Add item</button>
    </div>

    <div class="card-shell p-2 card-shadow" style="min-height:2.5rem">
      <SortableList.Root ondragend={handleDragEnd} aria-label={listLabel}>
        {#each rows as row, index (row.id)}
          <SortableList.Item id={row.id} {index} aria-label={`${row.label || 'Untitled'}, level ${row.depth + 1}`}>
            <div class="flex items-center gap-2 p-2" style={`margin-left:${row.depth * 1.5}rem`}>
              <input class="input input-sm flex-1" placeholder="Label" aria-label="Label" bind:value={row.label} />
              <input
                class="input input-sm flex-1"
                placeholder="/path or https://example.com"
                list="cairn-nav-pages"
                aria-label="URL"
                bind:value={row.url}
              />
              <button type="button" class="btn btn-xs btn-ghost" onclick={() => outdent(index)} aria-label="Outdent">&larr;</button>
              <button type="button" class="btn btn-xs btn-ghost" onclick={() => indent(index)} aria-label="Indent">&rarr;</button>
              <button type="button" class="btn btn-xs btn-ghost text-error" data-remove={row.id} onclick={() => removeRow(row.id)} aria-label={`Remove ${row.label}`}>&times;</button>
            </div>
          </SortableList.Item>
        {/each}
      </SortableList.Root>
    </div>

  {/if}

  <datalist id="cairn-nav-pages">
    {#each data.pages as p (p.url)}
      <option value={p.url}>{p.label}</option>
    {/each}
  </datalist>

  {#if rows.length > 0 || data.tree.length > 0}
    <div class="mt-4">
      <button type="submit" class="btn btn-primary btn-sm" aria-disabled={saving || undefined} aria-busy={saving}>
        {#if saving}<span class="loading loading-spinner loading-xs" aria-hidden="true"></span> Saving…{:else}Save changes{/if}
      </button>
    </div>
  {/if}
</form>
