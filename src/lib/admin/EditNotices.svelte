<!--
@component
The edit screen's notices, above the edit form: the two screen-reader live regions, the flash
strip and its publish-action links, the failure and refusal banners, the advisory notices with
the fragment blast-radius line, and the two post-save warnings. Every message is computed by the
notices module (edit-notices.svelte.ts) and the submit state (edit-submit.svelte.ts); this
component only lays them out.
-->
<script lang="ts">
  import type { EditData } from '../sveltekit/content-routes.js';
  import type { createEditNotices, RenderNotice } from './edit-notices.svelte.js';
  import { ERROR_BANNER_ID, type createEditSubmit } from './edit-submit.svelte.js';

  interface Props {
    /** The edit load's data, for the flash kind, the publish actions, and the singular name. */
    data: Pick<EditData, 'flash' | 'publishActions' | 'singular'>;
    /** The notices module: every banner, warning, and live-region message. */
    notices: Pick<
      ReturnType<typeof createEditNotices>,
      | 'politeMessage'
      | 'assertiveAnnouncement'
      | 'flash'
      | 'formError'
      | 'deleteRefusedLinks'
      | 'deleteRefusedByInclusion'
      | 'visibleBrokenLinks'
      | 'removeBrokenLink'
      | 'renderNotices'
      | 'fragmentBlastRadiusLine'
      | 'draftWarning'
      | 'draftBody'
      | 'referenceWarning'
      | 'referenceBody'
      | 'referenceNotice'
    >;
    /** The submit state, for the in-place failure notice and its sign-in link. */
    submit: Pick<ReturnType<typeof createEditSubmit>, 'failedInPlace' | 'failureNotice' | 'signInHref'>;
  }

  let { data, notices, submit }: Props = $props();
</script>

<div class="sr-only" aria-live="polite">{notices.politeMessage}</div>
<div class="sr-only" aria-live="assertive">{notices.assertiveAnnouncement}</div>

<!-- The feedback strip slides in directly under the one header band: @starting-style drives the
     entry, so the motion is pure CSS and the admin sheet's prefers-reduced-motion rule squashes it. -->
{#if notices.flash}
  <div class="cairn-feedback alert alert-success mb-4 type-body transition-[opacity,translate] duration-(--cairn-dur-base) starting:-translate-y-2 starting:opacity-0">
    {notices.flash}
  </div>
{/if}
<!-- The site's publish-actions next-step links (`publishActions` on `createCairnAdmin`):
     quiet links beside the publish-success strip, never their alert. They render only alongside
     the published flash, so a mid-edit reload of a previously published entry never shows a stale set. -->
{#if !submit.failedInPlace && data.flash === 'published' && data.publishActions.length}
  <div class="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1 type-body">
    {#each data.publishActions as action (action.label)}
      <a class="link link-primary" href={action.href}>{action.label}</a>
    {/each}
  </div>
{/if}
<!-- The editor's failure notice describes the latest attempt, so while it shows, the earlier
     attempt's server message and broken-link list stand down rather than read as current. -->
{#if submit.failureNotice}
  <div class="alert alert-warning mb-4 type-body">
    <span>{submit.failureNotice}</span>
    {#if submit.signInHref}
      <a class="link" href={submit.signInHref} target="_blank" rel="noopener">Sign in</a>
    {/if}
  </div>
{:else if notices.formError}
  <div id={ERROR_BANNER_ID} tabindex="-1" class="alert alert-error mb-4 type-body">{notices.formError}</div>
{/if}
{#if notices.deleteRefusedLinks.length}
  <div class="alert alert-error mb-4 flex-col items-start type-body">
    <p class="font-medium">This {data.singular.toLowerCase()} could not be deleted.</p>
    {#if notices.deleteRefusedByInclusion}
      <p>{notices.deleteRefusedLinks.length} {notices.deleteRefusedLinks.length === 1 ? 'entry includes' : 'entries include'} it. Remove the include first, then delete again.</p>
    {:else}
      <p>{notices.deleteRefusedLinks.length} {notices.deleteRefusedLinks.length === 1 ? 'entry' : 'entries'} now link to it. Remove or repoint the {notices.deleteRefusedLinks.length === 1 ? 'link' : 'links'} listed below, then delete again.</p>
    {/if}
    <ul class="mt-1 w-full">
      {#each notices.deleteRefusedLinks as link (link.concept + '/' + link.id)}
        <li>
          <a class="link" href={`/admin/${link.concept}/${link.id}`}>{link.title}</a>
        </li>
      {/each}
    </ul>
  </div>
{/if}
{#if notices.visibleBrokenLinks.length && !submit.failureNotice}
  <div class="alert alert-error mb-4 flex-col items-start type-body">
    <p>This entry links to {notices.visibleBrokenLinks.length === 1 ? 'an entry' : 'entries'} that {notices.visibleBrokenLinks.length === 1 ? "doesn't" : "don't"} exist. Remove the broken {notices.visibleBrokenLinks.length === 1 ? 'link' : 'links'} and save again.</p>
    <ul role="list" class="mt-1 w-full">
      {#each notices.visibleBrokenLinks as href (href)}
        <li class="flex items-center justify-between gap-2" role="listitem">
          <code class="type-meta">{href}</code>
          <button type="button" class="btn btn-xs" onclick={() => notices.removeBrokenLink(href)}>Remove link</button>
        </li>
      {/each}
    </ul>
  </div>
{/if}
<!-- The shared advisory notices: one live-region surface for every non-blocking editor warning. It
     carries the server's address-collision advisory and the client-derived needs-alt notice through
     one snippet. Each renders as one alert-warning row: the caution glyph, the message, an optional
     detail sentence, and a list of action rows. Each is a warning, never a block: the author can act
     on it or save without it. The leading glyph carries the state alongside the message, so the
     caution reads without relying on hue. A row with an href is a server advisory's link; a row with
     onAct is the needs-alt jump that runs an editor callback (selecting the image source, or focusing
     a hero alt input). -->
<!-- Keyed by index, not by notice.kind: the kind is a free string with no uniqueness constraint, so
     two notices of one kind would otherwise throw each_key_duplicate. The list is append-only and
     never reordered, so the index is a stable key here. -->
{#snippet advisoryNotices(list: RenderNotice[])}
  {#each list as notice, i (i)}
    <div class="alert alert-warning mb-4 flex-col items-start type-body">
      <p class="flex items-center gap-2 font-medium">
        <svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.75" d="M12 9v4m0 4h.01M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
        </svg>
        <span>{notice.message}</span>
      </p>
      {#if notice.detail}
        <p>{notice.detail}</p>
      {/if}
      {#if notice.rows.length}
        <ul role="list" class="mt-1 w-full">
          {#each notice.rows as row, i (i)}
            <li class="flex items-center justify-between gap-2" role="listitem">
              {#if row.rowLabel}
                <!-- A body needs-alt row labels with its source reference in a code span; a hero row
                     and any future labelled row use a plain label. -->
                {#if row.rowCode}
                  <code class="type-meta">{row.rowLabel}</code>
                {:else}
                  <span class="type-meta font-medium">{row.rowLabel}</span>
                {/if}
              {/if}
              {#if row.href}
                <a class="btn btn-xs" href={row.href}>{row.label}</a>
              {:else}
                <button type="button" class="btn btn-xs" onclick={row.onAct}>{row.label}</button>
              {/if}
            </li>
          {/each}
        </ul>
      {/if}
    </div>
  {/each}
{/snippet}

<!-- The role="status" live region renders unconditionally (present and empty at load), so when the
     first notice appears it announces; a region conditionally mounted with its first content may not
     be observed by assistive tech (WCAG 4.1.3). The notices gate on their presence, so an empty
     region shows nothing. A plain wrapper (not display:contents) carries the role, since some
     assistive tech drops a role off a display:contents box. The fragment blast-radius line shares
     this region rather than getting a separate one: a plain muted line, not an alert-warning box,
     since it names a fact rather than a problem to fix. -->
<div role="status">
  {@render advisoryNotices(notices.renderNotices)}
  {#if notices.fragmentBlastRadiusLine}
    <p class="mb-4 type-body text-muted">{notices.fragmentBlastRadiusLine}</p>
  {/if}
</div>
{#if notices.draftWarning}
  <div class="alert alert-warning mb-4 type-body">
    Saved. {notices.draftBody}
  </div>
{/if}
{#if notices.referenceWarning}
  <div class="alert alert-warning mb-4 type-body">
    {notices.draftWarning ? notices.referenceBody : notices.referenceNotice}
  </div>
{/if}

<style>
  /* A naming hook with no visual role of its own: the strip's real styling rides on the Tailwind
     utilities in its class attribute. The rule carries only an inert custom property, never read
     anywhere, since an empty ruleset both fails svelte-check's lint and (were it `all: revert`
     instead) would sit unlayered and outrank the sibling Tailwind utilities the cascade layers
     otherwise protect. */
  .cairn-feedback {
    --cairn-naming-hook: true;
  }
</style>
