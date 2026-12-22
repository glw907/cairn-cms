# Share a draft preview

A preview link opens an unpublished draft at `/preview/<token>`, outside the admin, with no sign-in.
The link is the credential: whoever holds it reads the draft until it expires, is revoked, or the
draft ends. The editor's **Share preview** group and its mint and revoke actions ship with
`createCairnAdmin`. The site supplies a table and a route. A scaffolded site already has both and
only applies the migration.

Two unrelated seams share the word. `CairnRuntime.preview` (`PreviewConfig`, set by the adapter's
`editor.preview`) styles the admin editor's own preview pane, resolved per entry as
`EditData.preview`, and carries no token. The public preview token family below is a separate
subsystem. They never interact.

## Set it up

1. Needs an `AUTH_DB` binding with its `migrate` scripts and `PUBLIC_ORIGIN` on the Worker (links are
   built from it, never the request host; a mint without it throws).
2. Apply `0003_preview.sql` with `npm run migrate:remote` and `npm run migrate`. Scripts whose
   `--dir` names `node_modules/@glw907/cairn-cms/migrations` already apply it; a site that keeps its
   own migration files copies it into its own folder first. Until then every mint answers
   `The preview_tokens table is missing.`
3. Mount the route inside the entry pages' layout group (`src/routes/(site)/preview/[token]/`), so
   the site's stylesheets and chrome apply. The directory must be `preview/[token]`.

   ```ts
   // src/routes/(site)/preview/[token]/+page.server.ts
   export { previewPageLoad as load } from '@glw907/cairn-cms/stock/preview';

   export const prerender = false;
   ```

   `prerender = false` is required (a prerendered copy would ship a token; `loadPreview` throws at
   build). The stock loader calls `loadPreview` with the site's runtime and the entry pages'
   `PublicRoutesConfig`, the one `stock/public-routes` exports, and adds each entry's reference
   edges. Its `home` branch runs after `loadPreview` has verified the token, and the posts come
   from the published index, so a preview shows no other draft. A site whose entry route builds
   its own config, or that has no home page convention, writes its own `load` over `loadPreview`
   from `@glw907/cairn-cms/sveltekit` with that config.
4. In `+page.svelte`, render `<PreviewBanner preview={data.preview} />` from
   `@glw907/cairn-cms/public`, then the entry pages' article view. In a scaffolded site this file is
   a shell that imports the theme's `ArticleView` from the package and renders
   `<ArticleView {data} home={data.home} preview />`. `preview` leaves out the canonical, `og:url`,
   and the twin link, and `home` gives the `home` page its news list. The banner reads `--cairn-preview-bg`, `-border`,
   `-fg`, `-link`, `-radius`.

A link lives seven days, a fixed lifetime with no option.

A parent layout's `load` runs for the preview route and its data reaches an anonymous link holder.
Keep privileged values out of shared layouts or branch on `route.id`. Suppress analytics and error
reporting that would carry the URL.

## Lifecycle and refusals

The link renders the draft while the holding branch exists; after publish (or discarding an edit of
a live entry) it shows "This preview has ended." with a link to the page; delete, rename, or
discarding a never-published entry clears its links; revoke clears all. Every non-rendering case is
the same 404 (a missing `AUTH_DB` is 503), and every response carries `cache-control: private,
no-store`, `x-robots-tag: noindex, nofollow`, `referrer-policy: no-referrer`. The `preview.refused`
record's `reason` is the diagnosis; see `references/log-events.md`.
