<!--
@component
One concept's list view, dressed to the office gold standard and built on the admin toolkit. A
toolbar partitions by publish state (a segmented filter with live counts) beside an orthogonal
Hidden filter. The list is a sortable table of one-line rows composed at the document list's 3xl
natural measure: the title, the date, the publish-state chip, and a quiet delete action. A draft
row de-emphasizes and carries an eye-off Hidden tag inline beside the title. The header's New
button is the one create affordance on a populated list (the empty state carries its CTA).
Filtering, sorting, and paging run over the loaded entries in component state.
@beta
-->
<script lang="ts">
  import { slugify } from '../content/ids.js';
  import type { ContentFormFailure, EntrySummary, ListData } from '../sveltekit/content-routes.js';
  import AdminDialog from './AdminDialog.svelte';
  import CsrfField from './CsrfField.svelte';
  import DeleteDialog from './DeleteDialog.svelte';
  import { tick } from 'svelte';
  import { enhance } from '$app/forms';
  import { FAILURE_NOTICE, deleteRefusalText, focusOnMount, refusalSubmit } from './refusal.js';
  import { SearchIcon, ArrowUpIcon, ArrowDownIcon, ChevronsUpDownIcon, PlusIcon, Trash2Icon } from './admin-icons.js';
  import EyeOffIcon from '@lucide/svelte/icons/eye-off';
  import {
    PageHeader,
    ListToolbar,
    AdminTable,
    Pagination,
    StatusChip,
    EmptyState,
    formatCivilDate,
    type ListToolbarFilter,
  } from '../admin-toolkit/index.js';
  // itemNoun retired from the `/admin-toolkit` barrel (zero external consumers), so this internal
  // caller reaches it at its module instead of through the subpath a site importer would use.
  import { itemNoun } from '../admin-toolkit/format.js';
  import { createReannounce } from './reannounce.svelte.js';

  interface Props {
    /** The list load's data: the concept, its entries, and any inline or form errors. */
    data: ListData;
    /** The last `?/create` or `?/delete` action result. A blocked delete carries the refused entry
     *  id and its inbound linkers so the list names the blockers (block-until-clean); a blocked
     *  create carries only the shared `error` summary. */
    form?: ContentFormFailure | null;
  }

  let { data, form = null }: Props = $props();

  // The entry a `?/delete` refused, its inbound links, and which gate refused it, keyed by the
  // posted id. Null when the last submit succeeded, refused nothing, or none ran. `form.inboundKind`
  // defaults to `'link'` when absent, so a fragment the fragments gate blocked renders the include
  // copy family and a fragment the links gate blocked (a fragment can itself be a link target)
  // still renders the link family.
  const deleteRefused = $derived(
    form?.inboundLinks?.length
      ? { id: form.id, inboundLinks: form.inboundLinks, inboundKind: form.inboundKind ?? 'link' }
      : null,
  );

  // A delete refused with an empty blockers list. Only a delete's refusal carries `inboundLinks`, so
  // a create refusal never matches.
  const unlistedDelete = $derived(form?.inboundLinks?.length === 0 ? form : null);

  // One DeleteDialog serves every row. Its entry is the row the editor picked, else the refused
  // row; the dialog carries the CSRF field and posts `concept` and `id` itself.
  let deleteDialog = $state<ReturnType<typeof DeleteDialog> | null>(null);
  let pickedId = $state<string | null>(null);
  const deleteTarget = $derived(
    data.entries.find((e) => e.id === pickedId) ?? data.entries.find((e) => e.id === deleteRefused?.id),
  );
  // The refusal, only when it belongs to the entry the dialog now targets.
  const targetRefusal = $derived(
    deleteTarget !== undefined && deleteRefused?.id === deleteTarget.id ? deleteRefused : null,
  );
  // The origin is captured by the handler: `currentTarget` is null after the await, and Safari
  // does not focus a button on click, so the dialog cannot recover the opener itself.
  async function openDelete(id: string, origin: HTMLElement) {
    pickedId = id;
    await tick();
    deleteDialog?.open(origin);
  }

  type SortKey = 'title' | 'date';
  // The triage runs on two independent axes. A pick-one publish-state partition (`all` passes
  // everything, `pending` is new + edited, `published` is live-as-is) and a separate Hidden
  // filter that composes with it. They are orthogonal: a published-but-hidden entry is on main
  // (so it counts as Published) and also hidden from the public site (so it counts as Hidden).
  type Partition = 'all' | 'pending' | 'published';
  let query = $state('');
  let partition = $state<Partition>('all');
  let hiddenOnly = $state(false);
  let sortKey = $state<SortKey>('date');
  // Newest first by default: a dated concept reads most-recent-on-top, the usual CMS convention.
  let sortAsc = $state(false);
  let pageSize = $state(10);

  // Triage counts over the full loaded set, each axis counted independently. Pending is new +
  // edited (status !== 'published'); Published is every entry that is live, edited or not
  // (status !== 'new'); Hidden is the draft rows. The axes overlap: an edited live entry counts in
  // BOTH Pending and Published, and a published-but-hidden entry counts in BOTH Published and
  // Hidden. All is the unconditional total.
  const counts = $derived({
    all: data.entries.length,
    pending: data.entries.filter((e) => e.status !== 'published').length,
    published: data.entries.filter((e) => e.status !== 'new').length,
    hidden: data.entries.filter((e) => e.draft).length,
  });

  // The three publish-state segments, in display order. Each names its partition value, its label,
  // and the count axis it shows; the toolbar's segmented filter loops these as its options.
  const segments: { value: Partition; label: string; count: () => number }[] = [
    { value: 'all', label: 'All', count: () => counts.all },
    { value: 'pending', label: 'Unpublished changes', count: () => counts.pending },
    { value: 'published', label: 'Published', count: () => counts.published },
  ];

  function matchesPartition(entry: EntrySummary): boolean {
    switch (partition) {
      case 'pending':
        return entry.status !== 'published';
      case 'published':
        return entry.status !== 'new';
      default:
        return true;
    }
  }

  // Compose the partition and the Hidden axis with the search query; sort and paging run
  // downstream. Hidden is orthogonal: when on, it narrows the partition to its draft rows.
  const filtered = $derived(
    data.entries.filter(
      (e) =>
        matchesPartition(e) &&
        (!hiddenOnly || e.draft === true) &&
        e.title.toLowerCase().includes(query.trim().toLowerCase()),
    ),
  );

  function setPartition(next: string) {
    partition = next as Partition;
    goToPage(1);
  }

  function setHiddenOnly(next: string) {
    hiddenOnly = next === 'hidden';
    goToPage(1);
  }

  function clearSearch() {
    query = '';
    goToPage(1);
  }

  // The toolbar's two independent segmented filters (the admin toolkit's ListToolbar): the
  // publish-state partition and the orthogonal Hidden filter. Both ride the same graduated
  // segmented-display contract (an ARIA radiogroup, roving tabindex, a non-color check glyph)
  // ConceptList's pre-toolbar segmented control originated.
  const partitionFilter: ListToolbarFilter = $derived({
    id: 'partition',
    label: 'Filter by publish state',
    display: 'segmented',
    options: segments.map((seg) => ({ value: seg.value, label: seg.label, count: seg.count() })),
    value: partition,
    onChange: setPartition,
  });

  const hiddenFilter: ListToolbarFilter = $derived({
    id: 'hidden',
    label: 'Filter by visibility',
    display: 'segmented',
    options: [
      { value: 'all', label: 'All' },
      { value: 'hidden', label: 'Hidden', count: counts.hidden },
    ],
    value: hiddenOnly ? 'hidden' : 'all',
    onChange: setHiddenOnly,
  });

  // Hidden is a row treatment: a draft row de-emphasizes its TITLE by opacity (the title is
  // high-contrast base-content, so it stays above the AA text floor when dimmed). The already-muted
  // summary line is left at full strength: stacking opacity on muted text drops it below 4.5:1 in
  // the light theme, so the dimmed title plus the eye-off tag carry the "hidden" read instead.
  const draftDim = 'opacity-[0.62]';

  // Sort key for one entry: the lowercased title, or the ISO date string (lexical order is
  // chronological). A null date sorts as the empty string.
  function sortValue(entry: EntrySummary): string {
    if (sortKey === 'title') return entry.title.toLowerCase();
    return entry.date ?? '';
  }

  // Codepoint compare, matching the prior `<`/`>` ordering exactly. Avoids localeCompare so the
  // order stays identical to before this refactor.
  function compareStrings(a: string, b: string): number {
    if (a < b) return -1;
    if (a > b) return 1;
    return 0;
  }

  const sorted = $derived(
    [...filtered].sort((a, b) => {
      const cmp = compareStrings(sortValue(a), sortValue(b));
      return sortAsc ? cmp : -cmp;
    }),
  );

  const pageCount = $derived(Math.max(1, Math.ceil(sorted.length / pageSize)));
  // The page shown. Paging, a filter, a search, a sort, or a page-size change sets it through
  // `goToPage`. When a load shrinks the list below it, the page count changes and the page clamps
  // to the last one, and the clamp is kept as the page asked for, so a later grow stays where
  // the editor is looking. `asked` is plain, not `$state`, because only the page count and the
  // emptiness below drive the recompute.
  // WATCH: these deriveds write `asked`, which is safe only while a derived run is never discarded;
  // if the package adopts Svelte's async mode, re-check this clamp and the reset below.
  let asked = 1;
  // Whether the concept has any entries. An empty list renders no pager, so nothing reads the page
  // then; the markup reads this on every load, so it is the one place that sees a list empty out,
  // and it sends the page asked for back to 1. The page reads it too, because a list that grows
  // back to its old size brings back the old page count, which alone would leave the page stale.
  const hasEntries = $derived.by(() => {
    const has = data.entries.length > 0;
    if (!has) asked = 1;
    return has;
  });
  let page = $derived.by(() => (hasEntries ? (asked = Math.min(asked, pageCount)) : 1));
  function goToPage(next: number) {
    asked = next;
    page = next;
  }
  const pageRows = $derived(sorted.slice((page - 1) * pageSize, page * pageSize));

  function toggleSort(key: SortKey) {
    if (sortKey === key) sortAsc = !sortAsc;
    else {
      sortKey = key;
      sortAsc = true;
    }
    goToPage(1);
  }

  // --- create form state, shown in a header-triggered dialog ---
  let createDialog = $state<ReturnType<typeof AdminDialog> | null>(null);
  // Pending from submit until the result lands, so the button shows a calm working state. A create
  // that goes through navigates away, so the flag clears only on a refusal.
  let creating = $state(false);
  // Whether the last result belongs to the create form. `ContentFormFailure` has no discriminator,
  // so the create form's own callback sets this, and closing the dialog clears it. A result that
  // lands after the dialog closed leaves it unset, so the refusal shows in the page banner.
  let createRefused = $state(false);
  // The notice for a create request that failed outright. A fresh object per failure keys the
  // dialog's alert, so a repeat failure takes focus again.
  let createNotice = $state<{ text: string } | null>(null);
  // The `form` a closed dialog was showing, so the page banner does not take its refusal over.
  let closedCreateForm = $state<ContentFormFailure | null>(null);
  // The last create result that did not navigate away. `text` holds the words of a refusal or
  // failure that landed after the editor closed the dialog: no alert takes focus then, so the page
  // banner shows it and the polite region speaks it. A result inside the open dialog keeps `text`
  // null, since its alert takes focus, and it replaces any older late message, so the region never
  // falls back to one. An `error` result brings no new `form`, so each result is a fresh object and
  // a repeat speaks again. It holds only over the load it landed on, and it is raw because a proxy
  // of that load would never match it. `refusal` is the delete refusal on screen when it landed: a
  // delete refused after it is the later arrival and leads instead. Reopening the dialog leaves it
  // in place, because clearing it there would re-speak an older message under the modal.
  let createResult = $state.raw<{
    /** The late message, or null for a result the open dialog showed. */
    text: string | null;
    over: ListData;
    refusal: ContentFormFailure | null;
  } | null>(null);
  const createResultCurrent = $derived(
    createResult?.over === data && (!deleteRefused || form === createResult.refusal) ? createResult : null,
  );
  const submitCreate = refusalSubmit({
    isPending: () => creating,
    setPending: (pending) => (creating = pending),
    onResult: (result) => {
      createRefused = createDialog?.isOpen() ?? false;
      createNotice = result.type === 'error' ? { text: FAILURE_NOTICE } : null;
      if (result.type === 'success') return;
      const refused = result.type === 'failure' && typeof result.data?.error === 'string' ? result.data.error : undefined;
      const text = createRefused ? null : (createNotice?.text ?? refused ?? form?.error ?? null);
      createResult = { text, over: data, refusal: deleteRefused ? form : null };
    },
  });
  const createError = $derived(createNotice?.text ?? form?.error ?? '');
  function onCreateClose() {
    if (createRefused) closedCreateForm = form;
    createRefused = false;
    createNotice = null;
  }
  let title = $state('');
  let slug = $state('');
  let slugEdited = $state(false);
  // Default the date client-side so the SSR pass and hydration agree across UTC midnight.
  let dateDefault = $state('');
  $effect(() => {
    dateDefault = new Date().toISOString().slice(0, 10);
  });
  const derivedSlug = $derived(slugEdited ? slug : slugify(title));
  const slugPlaceholder = $derived(data.dated ? 'my-entry' : 'about-us');
  // The create affordances name one new item, so they read in the singular ("New post"), picked
  // through the toolkit's shared `itemNoun` grammar (the same one/many selector Pagination and
  // ListToolbar's count lines use). The descriptor defaults `singular` to the label, so it is
  // always set.
  const createNoun = $derived(itemNoun(1, data.singular));
  // A delete refusal is about the one entry the author tried to delete, so its copy reads in the
  // singular too ("This post ..."). The announcement and the visible banner below read these same
  // words.
  const deleteRefusal = $derived(
    deleteRefused ? deleteRefusalText(data.singular, deleteRefused.inboundLinks.length, deleteRefused.inboundKind) : null,
  );

  // Shared column-header typography: small uppercase muted labels. The sort buttons add their
  // flex layout and a hover affordance on top of this.
  const headerLabel = 'type-label font-semibold uppercase tracking-[0.08em] text-muted';
  // `relative` plus the `before:` hit-area pair expand the button's EFFECTIVE tap region past its
  // 16px-tall painted box, an outward `::before` inset
  // rather than inflating the type-label font size to reach the 24px floor, and a
  // negative z-index keeps the expanded plate from painting over the button's text and hover
  // color. There is deliberately no explicit before-content utility here: Tailwind's `before:`
  // variant already emits `content: var(--tw-content)` on every `before:`-prefixed utility, and
  // the sheet's universal reset sets that custom property to an empty string on every
  // element, so the pseudo-element still paints without a utility naming the content explicitly.
  // Naming the utility here (even in a comment) would also compile it back into the built sheet,
  // since Tailwind's scanner reads comment text the same as markup.
  const sortButton =
    `relative inline-flex items-center gap-1 ${headerLabel} hover:text-base-content ` +
    `before:absolute before:inset-x-0 before:-inset-y-1.5 before:-z-10`;

  // The publish-all flash. A racing second admin can publish first, leaving this redirect
  // counting zero; say nothing then.
  const publishedAllMessage = $derived(
    data.publishedAll !== null && data.publishedAll > 0
      ? `Published ${data.publishedAll} ${data.publishedAll === 1 ? 'entry' : 'entries'}.`
      : '',
  );

  // The visible banner for the last submit. A create result that landed after its dialog closed
  // leads, even over a delete refusal that arrived before it. Otherwise a blocked create's fail()
  // leads, then the publish-all survivor's relayed formError. Null while a create refusal shows
  // inside the dialog, and while a delete refusal owns the screen, which renders its blockers panel
  // below instead.
  const formBanner = $derived(
    deleteRefused ? null : ((form && form !== closedCreateForm ? form.error : undefined) ?? data.formError),
  );
  const submitErrorNow = $derived(createRefused ? null : (createResultCurrent?.text ?? formBanner));

  // The one lifecycle outcome to announce (the visible alerts below keep their styling). The later
  // of a blocked delete and a create result leads, then the publish-all survivor's relayed
  // formError, then a load error. A create refused while its dialog is open speaks nothing here:
  // its alert takes focus, which speaks it. The delete announcement speaks the banner's words,
  // blocker count included, so a screen reader hears the magnitude before reaching the list. A
  // delete refused with no blockers to list speaks its own sentence, the one the banner shows.
  const lifecycleErrorNow = $derived(
    createResultCurrent
      ? (createResultCurrent.text ?? '')
      : (deleteRefusal?.announcement ?? unlistedDelete?.error ?? data.formError ?? data.error ?? ''),
  );

  // The polite live region re-announces a repeated error (reannounce.svelte.ts). The outcome's
  // source is the create result that leads, else the `form` a delete refusal arrives on, else the
  // `data` a load hands over, so a create refusal does not re-announce a load error.
  const liveSourceNow = $derived(createResultCurrent ?? (deleteRefused || unlistedDelete ? form : data));

  // While a create request is in flight, the banner and the region hold what they showed. Kit's
  // `applyAction` clears `form` and flushes before it sets the result, and in that empty moment the
  // choices above would bring an older message back. `creating` covers the whole request, and it
  // clears in the same task as the result lands, so the next read sees the settled result. `held`
  // is plain, not `$state`, because only `creating` and the choices above drive the recompute.
  // WATCH: the derived writes `held`, which is safe only while a derived run is never discarded; if
  // the package adopts Svelte's async mode, re-check this hold.
  let held = { banner: null as string | null, message: '', source: undefined as unknown };
  const shown = $derived.by(() =>
    creating ? held : (held = { banner: submitErrorNow, message: lifecycleErrorNow, source: liveSourceNow }),
  );
  const live = createReannounce({
    getSource: () => shown.source,
    getMessage: () => shown.message,
  });
</script>

<!-- The office natural-measure rule (design arc 2026-07-15): a document list composes at 3xl
     within the shell's 5xl ceiling, so short titles never open a dead band against the date. -->
<div class="mx-auto w-full max-w-3xl">

{#snippet headerAction()}
  <button type="button" class="btn btn-sm w-full shrink-0 btn-neutral tracking-small-semibold sm:w-auto" aria-haspopup="dialog" onclick={(e) => createDialog?.open(e.currentTarget)}>
    <PlusIcon class="size-4" aria-hidden="true" /> New {createNoun}
  </button>
{/snippet}

<PageHeader title={data.label} action={headerAction} />

<!-- One persistent live region announces the publish-all flash (the EditPage pattern): a
     {#if}-gated role element inserted fresh is announced inconsistently, so the visible alert
     below keeps its styling without a role and the message is announced once. -->
<div class="sr-only" aria-live="polite">{publishedAllMessage}</div>
<!-- One persistent polite region announces the lifecycle errors, re-announcing a repeat
     (reannounce.svelte.ts). The visible alerts below keep their styling and carry no live `role`. -->
<div class="sr-only" aria-live="polite">{live.text}</div>
{#if publishedAllMessage}
  <div class="alert alert-success mb-4 type-body">{publishedAllMessage}</div>
{/if}
{#if shown.banner}
  <div class="alert alert-error mb-4 type-body">{shown.banner}</div>
{/if}
{#if data.error}
  <div class="alert alert-warning mb-4 type-body">{data.error}</div>
{/if}

{#if deleteRefusal && deleteRefused}
  <!-- A `?/delete` was refused: name the blockers up front, matching the editor's refusal banner,
       so the author sees why without re-opening a dialog. The polite region above announces it, so
       the box itself carries no role or label (a bare div with an aria-label gets no accessible name).
       `flex-col` was inert: daisyUI's `.alert` is `display: grid`, laying its three children out as
       grid columns (an icon-plus-message alert's intended shape). Below `sm`, `grid-flow-row`
       plus a single-column template stack the title, the body paragraph, and the link list instead
       of crushing them into a narrow auto-sized column; at `sm` and above the alert keeps its
       existing column layout. Each stacked `<p>` carries `m-0`: the admin omits global Preflight, so
       a bare `<p>` keeps the browser's UA block margin, which does not collapse between CSS grid
       items and so stacks on top of the grid's 1rem gap, roughly tripling the title-to-body
       space. -->
  <div class="alert alert-error mb-4 max-sm:grid-flow-row max-sm:grid-cols-1 items-start type-body">
    <p class="m-0 font-medium">{deleteRefusal.title}</p>
    <p class="m-0">{deleteRefusal.detail}</p>
    <ul class="mt-1 w-full">
      {#each deleteRefused.inboundLinks as link (link.concept + '/' + link.id)}
        <li>
          <a class="link" href={`/admin/${link.concept}/${link.id}`}>{link.title}</a>
        </li>
      {/each}
    </ul>
  </div>
{/if}

{#if hasEntries}
  <div class="mb-3">
    <ListToolbar
      search={query}
      onSearch={(value) => { query = value; goToPage(1); }}
      searchLabel={`Search ${data.label}`}
      filters={[partitionFilter, hiddenFilter]}
      count={sorted.length}
      itemLabel={data.label.toLowerCase()}
    />
  </div>
{/if}

{#if !hasEntries}
  <!-- The empty state owns the content area (no card): the cairn mark, concept-named copy, and the
       create CTA centered on a tall fill, so a first-run office reads as composed. -->
  {#snippet emptyAction()}
    <button type="button" class="btn btn-sm btn-neutral tracking-small-semibold" aria-haspopup="dialog" onclick={(e) => createDialog?.open(e.currentTarget)}>
      <PlusIcon class="size-4" aria-hidden="true" /> New {createNoun}
    </button>
  {/snippet}
  <EmptyState heading={`No ${data.label.toLowerCase()} yet`} message="Stack your first one and it will show up here." action={emptyAction} />
{:else}
  <div class="mb-2 overflow-hidden card-shell card-shadow">
    <AdminTable density="sm" rowCount={pageRows.length}>
      {#snippet header()}
        <!-- Frame zones (the column-header row) carry the sidebar's gentle band so content rows are
             the card's only white rows; the first column insets to the card's corner radius. -->
        <th class="pl-6" scope="col" aria-sort={sortKey === 'title' ? (sortAsc ? 'ascending' : 'descending') : 'none'}>
          <button type="button" class={sortButton} aria-label="Sort by title" onclick={() => toggleSort('title')}>
            Title
            {#if sortKey === 'title'}
              {#if sortAsc}<ArrowUpIcon class="size-3" aria-hidden="true" />{:else}<ArrowDownIcon class="size-3" aria-hidden="true" />{/if}
            {:else}<ChevronsUpDownIcon class="size-3 opacity-40" aria-hidden="true" />{/if}
          </button>
        </th>
        {#if data.dated}
          <!-- w-32, not w-28: a two-digit day ("May 18, 2026") needs a few px more than the
               column had (audit finding 10), which wrapped it to two lines while a single-digit
               day fit. whitespace-nowrap on the cell below is the actual no-wrap guarantee; the
               wider column keeps that text from crowding the Status column beside it. -->
          <th class="hidden w-32 sm:table-cell" scope="col" aria-sort={sortKey === 'date' ? (sortAsc ? 'ascending' : 'descending') : 'none'}>
            <button type="button" class={sortButton} aria-label="Sort by date" onclick={() => toggleSort('date')}>
              Date
              {#if sortKey === 'date'}
                {#if sortAsc}<ArrowUpIcon class="size-3" aria-hidden="true" />{:else}<ArrowDownIcon class="size-3" aria-hidden="true" />{/if}
              {:else}<ChevronsUpDownIcon class="size-3 opacity-40" aria-hidden="true" />{/if}
            </button>
          </th>
        {/if}
        <!-- Status and Actions trade the table's default cell padding for a tighter one below sm,
             so their columns give the title column the freed width instead of the desktop-width
             columns the audit flagged (finding 8). -->
        <th class="{headerLabel} w-16 px-2 sm:w-28 sm:px-4" scope="col">Status</th>
        <th class="w-12 px-2 text-right sm:px-4" scope="col"><span class="sr-only">Actions</span></th>
      {/snippet}
      {#snippet children()}
        {#each pageRows as entry (entry.id)}
          <tr class="transition-colors hover:bg-base-200/60">
            <td class="max-w-0 py-2 pl-6">
              <!-- One-line row (density ruling, design arc 2026-07-15): the scan job is
                   title-status-date, so the summary line stays off the office list and the
                   Hidden tag sits inline beside the title. -->
              <div class="flex items-center gap-2">
                <!-- `py-1` grows the link's box past its 19px line-height to the 24px touch-target
                     floor: real padding on the anchor's border box, not a font-size bump. `::before`
                     expansion (ConceptList's other touch-target fix, above) does not reach here since
                     `truncate`'s `overflow: hidden` would clip an outward pseudo-element. -->
                <a class="truncate py-1 type-subtitle font-medium hover:text-primary hover:underline {entry.draft ? draftDim : ''}" href={`/admin/${data.conceptId}/${entry.id}`}>{entry.title}</a>
                {#if entry.draft}
                  <!-- Hidden is a row treatment, not a status badge: the row de-emphasizes and an
                       eye-off tag sits by the title, leaving the Status cell to its publish chip. -->
                  <span class="inline-flex shrink-0 items-center gap-1 type-label font-semibold uppercase tracking-[0.02em] text-muted">
                    <EyeOffIcon class="size-3" aria-hidden="true" />Hidden
                  </span>
                {/if}
              </div>
            </td>
            {#if data.dated}<td class="hidden w-32 whitespace-nowrap tabular-nums text-muted sm:table-cell py-2 type-subtitle">{formatCivilDate(entry.date, { fallback: 'Not yet' })}</td>{/if}
            <td class="w-16 px-2 py-2 sm:w-28 sm:px-4">
              <!-- One chip family, expressed on the toolkit's second-generation StatusChip
                   register grammar (https://github.com/glw907/cairn-cms/blob/pre-agent-first/docs/internal/probes/2026-08-26-chip-registers-v2.md;
                   design arc: https://github.com/glw907/cairn-cms/blob/pre-agent-first/docs/internal/record/2026-07-15-design-arc-log.md):
                   New, Edited, and Published all take the quiet
                   register (the migration map's neutral/info -> quiet), leaving the label text
                   itself as the distinguishing signal; the register carries no chip-level
                   danger/act-on tier the probe did not ratify. -->
              {#if entry.status === 'new'}<StatusChip label="New" size="xs" />
              {:else if entry.status === 'edited'}<StatusChip label="Edited" size="xs" />
              {:else}<StatusChip label="Published" size="xs" />{/if}
            </td>
            <td class="w-12 px-2 py-2 text-right sm:px-4">
              {#if deleteRefused?.id === entry.id}
                <!-- A prior delete was refused: the shared dialog names the blockers and offers no confirm. -->
                <button type="button" class="btn btn-sm btn-ghost text-error" aria-haspopup="dialog" aria-label="Delete {entry.title}" onclick={(e) => openDelete(entry.id, e.currentTarget)}>
                  Delete
                </button>
              {:else}
                <button type="button" class="btn btn-ghost btn-sm text-base-content/60 hover:text-base-content focus-visible:text-base-content" aria-haspopup="dialog" aria-label="Delete {entry.title}" onclick={(e) => openDelete(entry.id, e.currentTarget)}>
                  <Trash2Icon class="size-4" aria-hidden="true" />
                </button>
              {/if}
            </td>
          </tr>
        {/each}
      {/snippet}
      {#snippet empty()}
        <!-- A filter or a search narrowed the list to zero; the entries exist, none match. Offer the
             way back: a search query clears, a filter is named in the copy. -->
        <div role="status" class="flex flex-col items-center gap-3">
          <SearchIcon class="size-8 text-subtle opacity-40" aria-hidden="true" />
          {#if query.trim()}
            <p class="type-body text-muted">No {data.label.toLowerCase()} match <span class="font-medium text-base-content">“{query}”</span>.</p>
            <button type="button" class="type-meta font-medium text-primary underline [text-underline-offset:2px]" onclick={clearSearch}>Clear search</button>
          {:else}
            <p class="type-body text-muted">No {data.label.toLowerCase()} match this filter.</p>
          {/if}
        </div>
      {/snippet}
    </AdminTable>
  </div>
  <DeleteDialog
    bind:this={deleteDialog}
    conceptId={data.conceptId}
    id={deleteTarget?.id ?? ''}
    singular={data.singular}
    entryTitle={deleteTarget?.title}
    inboundLinks={targetRefusal?.inboundLinks ?? []}
    inboundKind={targetRefusal?.inboundKind ?? 'link'}
    pending={deleteTarget ? deleteTarget.status !== 'published' : false}
  />
  <div class="mb-4">
    <Pagination
      page={page}
      pageCount={pageCount}
      onPageChange={goToPage}
      totalItems={sorted.length}
      pageSize={pageSize}
      itemLabel={data.label.toLowerCase()}
      pageSizeOptions={[10, 25, 50]}
      onPageSizeChange={(size) => { pageSize = size; goToPage(1); }}
    />
  </div>
{/if}
</div>

<AdminDialog aria-labelledby="cairn-create-dialog-title" backdrop bind:this={createDialog} onclose={onCreateClose}>
  <div class="modal-box">
    <div class="mb-3 flex items-center justify-between">
      <h2 id="cairn-create-dialog-title" class="type-heading font-bold font-[family-name:var(--font-display)]">New {createNoun}</h2>
      <button type="button" class="btn btn-ghost btn-sm" aria-label="Close" onclick={() => createDialog?.close()}>✕</button>
    </div>
    <form method="POST" action="?/create" use:enhance={submitCreate} class="flex flex-col gap-3">
      <CsrfField />
      <!-- A refused create answers in place, so the dialog stays open and the refusal takes focus on
           mount; the key remounts it for each fresh result. -->
      {#key createNotice ?? form}
        {#if createRefused && createError}
          <div class="alert alert-error type-body" tabindex="-1" use:focusOnMount>{createError}</div>
        {/if}
      {/key}
      <label class="flex flex-col gap-label">
        <span class="type-body font-medium">Title</span>
        <input class="input w-full" name="title" bind:value={title} required />
      </label>
      <label class="flex flex-col gap-label">
        <span class="type-body font-medium">{data.routable ? 'Address' : 'Name'}</span>
        <input
          class="input w-full"
          name="slug"
          placeholder={slugPlaceholder}
          value={derivedSlug}
          oninput={(e) => { slugEdited = true; slug = e.currentTarget.value; }}
        />
      </label>
      {#if data.dated}
        <label class="flex flex-col gap-label">
          <span class="type-body font-medium">Date</span>
          <input class="input w-full" type="date" name="date" value={dateDefault} />
        </label>
      {/if}
      <div class="modal-action">
        <button type="button" class="btn btn-sm" onclick={() => createDialog?.close()}>Cancel</button>
        <button type="submit" class="btn btn-sm btn-primary" disabled={creating} aria-busy={creating}>
          {#if creating}<span class="loading loading-spinner loading-xs" aria-hidden="true"></span> Creating…{:else}Create{/if}
        </button>
      </div>
    </form>
  </div>
</AdminDialog>
