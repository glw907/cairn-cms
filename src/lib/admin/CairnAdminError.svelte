<!--
@component
The admin's error page, which a site's `admin/+error.svelte` mounts. A failure in any `/admin/**`
page renders inside the admin shell, so a refusal or an unknown address reads as the admin's page,
not the public site's. A 403 and a 404 carry fixed copy, and any other 4xx shows the thrown
message. A status of 500 or more shows a fixed line, so raw server text never reaches the screen.
A 403 whose message starts `No access rule` shows that message in place of the role copy:
the dev backend throws it to name the access-map entry a target lacks.

A failure in the admin layout's own load has no layout above it to render inside, so SvelteKit
renders the site's root error page for it instead. This component's outer element carries
`data-cairn-admin-error`, so a test or a probe can tell this page from the public one.
@public
-->
<script lang="ts">
  import { page } from '$app/state';
  import { EmptyState } from '../admin-toolkit/index.js';

  const copy = $derived(
    page.status === 403
      ? {
          heading: "You don't have access to this page.",
          message: page.error?.message?.startsWith('No access rule')
            ? page.error.message
            : "Your role doesn't include this page. Ask the site owner if you need access.",
        }
      : page.status === 404
        ? {
            heading: "This page doesn't exist.",
            message: 'Check the address, or go back to the dashboard.',
          }
        : {
            heading: 'Something went wrong.',
            message: (page.status < 500 && page.error?.message) || 'Try again, or go back to the dashboard.',
          },
  );
</script>

<div data-cairn-admin-error>
  <EmptyState heading={copy.heading} headingLevel="h1" message={copy.message}>
    {#snippet action()}
      <a href="/admin" class="btn btn-neutral btn-sm">Back to the dashboard</a>
    {/snippet}
  </EmptyState>
</div>
