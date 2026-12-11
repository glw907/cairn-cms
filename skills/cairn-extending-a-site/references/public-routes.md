# Build the public routes

Public pages are site route files around engine builders. Everything prerenders from the deployed
commit except `/preview/[token]` (`references/draft-preview.md`). The shared modules ship in the
package under `@glw907/cairn-cms/stock/` (`site`, `public-routes`, `feed`), and a scaffold's route
files under `src/routes/` re-export the stock loaders.

Contents:

- [Shared inputs](#shared-inputs)
- [Entry pages and the head](#entry-pages-and-the-head)
- [Custom routes](#custom-routes)
- [The home page route](#the-home-page-route)
- [Feeds, sitemap, robots](#feeds-sitemap-robots)
- [Archive, tag pages, other heads](#archive-tag-pages-other-heads)
- [Editable menu](#editable-menu)
- [Build failures](#build-failures)

## Shared inputs

- One `createSiteResolver(cairn, files)` call, which `@glw907/cairn-cms/stock/site` makes over
  `src/content` and exports as `site` (`references/content-model.md` has the glob shape).
  `site.concept(id)` is one concept's index.
  `all()` and `byTag()` omit drafts unless `{ includeDrafts: true }`; `allTags()` and `adjacent()`
  always do; `byId` returns drafts, so check `draft` there.
- One origin string, no trailing slash, set to the deployed origin before a production build.
  It is the `publicOrigin` export in `src/site/cairn.config.ts`, which reads
  `deploy.publicOrigin` from `cairn-site.json`. The scaffold's record ships
  `https://showcase.test`. The build writes the origin into canonicals, `og:url`, feeds, and
  the sitemap. `PUBLIC_ORIGIN` in `wrangler.jsonc` is the Worker's runtime value for the same
  host. To change the domain by hand, edit both values, rebuild, and redeploy.
- One exported `PublicRoutesConfig` (`site`, `render`, `origin`, `siteName`, `description`,
  the required `resolveMedia` with `null` for a site with no media, plus `defaultImage` and
  `feeds`) shared by every route.

## Entry pages and the head

```ts
// src/routes/(site)/[...path]/+page.server.ts
export { entryPageLoad as load, entryPageEntries as entries } from '@glw907/cairn-cms/stock/entry';

export const prerender = true;
```

The stock loader builds its routes from `stock/public-routes`, adds each entry's reference edges,
and redirects `/home` to `/` when the site has a `home` page. A site that writes its own catch-all
builds the same routes by hand:

```ts
// src/routes/(site)/[...path]/+page.server.ts
import type { EntryGenerator, PageServerLoad } from './$types';
import { createPublicRoutes } from '@glw907/cairn-cms/delivery';
import { publicRoutesConfig } from '@glw907/cairn-cms/stock/public-routes';

export const prerender = true;
const routes = createPublicRoutes(publicRoutesConfig);
export const entries: EntryGenerator = () => routes.entries();
export const load: PageServerLoad = ({ url }) => routes.entryLoad({ url });
```

The page renders `CairnHead` (`@glw907/cairn-cms/public`) with `seo={data.seo}`, then
`{@html data.html}`. `titleTemplate` applies only when `title` is undefined.

For a table of contents, call `renderer.renderDocument(input)` in place of `render`. It returns
`{ html, headings }`, where `headings` is a `DocHeading[]` (`{ id, text, depth }`) in document
order, collected from the final tree after slugging and any site `rehypePlugins`.

`entryLoad` returns `EntryData<typeof site>`, a union over the adapter's concepts, so narrowing on
`data.concept` types `data.entry.frontmatter` from that concept's fields: inside
`if (data.concept === 'posts')`, `data.entry.frontmatter.image` is the posts field's value.

`loadPreview` infers the same type from the config you pass it, so a template shared with the preview
route takes `EntryData<typeof site>` as its prop type. A `PublicRoutesConfig` with no type argument gives
the untyped `EntryData`, where `concept` is a string and the frontmatter a record. Every typed value
assigns to it.

To show reference fields, return `references` from the same load:
`resolveReferences(site, descriptor, data.entry.frontmatter)` with the descriptor from
`buildSiteDescriptors(cairn)` matched on `data.concept`. `withReferences`, from
`@glw907/cairn-cms/stock/entry-data`, already does this on the entry and preview routes. Missing and draft
targets are dropped, so guard absent keys.

The head reads `description` always, and `image`, `robots`, `author` only when the fieldset declares
them. The hero and social image come from the key `image` alone: declare
`image: fields.image({ label: 'Hero image', seo: true })` (one `seo` image per concept). Set
`defaultImage` only to a file that exists; the scaffold leaves it unset. A
`resolveMedia` other than `null` turns hero resolution on.

Markdown twin: an `md` matcher in `src/params.ts` (`export const params = defineParams({ md: (param)
=> (param.endsWith('.md') ? param : undefined) })`, with `defineParams` from `@sveltejs/kit/params`;
there is no `src/params/` directory), a `[...path=md]/+server.ts` with
`routes.markdownEntries()` and `buildMarkdownResponse({ body })` from `routes.markdownLoad({ url })`, and
`markdownUrl` on `CairnHead`. `noindex` entries get no twin.

## Custom routes

A kind with `routing: 'custom'` has its pages served by a route the site writes, at the kind's
`permalink`. The catch-all leaves those entries out of `entries()` and `markdownEntries()`. For an
`events` kind at the default `/events/:slug`:

```ts
// src/routes/(site)/events/[slug]/+page.server.ts
import type { EntryGenerator, PageServerLoad } from './$types';
import { conceptEntryLoad } from '@glw907/cairn-cms/stock/concept-entry';
import { site } from '@glw907/cairn-cms/stock/site';

export const prerender = true;
export const entries: EntryGenerator = () => (site.concept('events')?.all() ?? []).map((e) => ({ slug: e.slug }));
export const load: PageServerLoad = (event) => conceptEntryLoad('events', event);
```

`conceptEntryLoad(kind, event)` reads the site's config through the stock site module and returns the
same `EntryData` as `entryLoad`, so the page renders `CairnHead` and `data.html` the same way. It
answers 404 for an address with no entry of that kind. It throws a `cairn:` line when the kind's
routing isn't `'custom'`. The kind gets no markdown twin.

The route's folders follow the kind's `permalink`: a `/events/:year/:slug` kind needs
`events/[year]/[slug]`, and `entries` returns both values. Until the kind has a published entry,
`entries` is empty and the build reports the route as unseen, so exempt it in `handleUnseenRoutes`.

Without the route, the catch-all throws `cairn: no route serves "<address>"` for the kind's
addresses. A page that links to one of them fails the build with that line.

## The home page route

The scaffold's `(site)/+page.server.ts` serves `/` with two lines, so the loader lives in the
engine:

```ts
export { load } from '@glw907/cairn-cms/stock/home';

export const prerender = true;
```

Its `(site)/+page.svelte` is a shell too. It renders the theme's home view, published under
`@glw907/cairn-cms/themes/<theme>/`, with the loader's data:

```svelte
<script lang="ts">
  import Home from '@glw907/cairn-cms/themes/waymark/Home.svelte';
  import type { PageData } from './$types';

  let { data }: { data: PageData } = $props();
</script>

<Home {data} />
```

To change the page's markup, copy the view into the site and rewrite each relative import to the
published path it names, such as `../../stock/date.js` to `@glw907/cairn-cms/stock/date`. Every
relative import in a packaged view names a published path.

When a published `pages` entry has the id `home`, `load` returns that page's data with a `home`
member and no archive lead; with no such page it returns archive page one under a lead for the
newest post. Every stock loader asks `hasHomePage(site)`, from `@glw907/cairn-cms/stock/site`,
whether the site has that page, so the routes treat it as one convention:

- `/home` answers a 308 to `/` from `stock/entry`'s `entryPageLoad`, so the page has one address. The entries
  generator keeps `/home`, which makes the build write the redirect into `_redirects`.
- `stock/markdown` drops the `home` page from its entries, so no `/home.md` is built.
- The archive starts at page one: `stock/archive-page` lists every post, its entries start at `1`,
  and page one drops `noindex`. With no posts it builds no archive page.
- `stock/sitemap` filters `/home` and lists `/archive/1` when posts exist.
- `@glw907/cairn-cms/stock/home` exports `splitAtLastRule`, which splits the rendered body at its
  last top-level `<hr>`, and `buildHomeData`, which returns the `home` prop with the newest three
  posts, `archiveUrl` `/archive/1`, and the `before` and `after` halves. The preview mount builds
  the same prop for the `home` page.
- `@glw907/cairn-cms/stock/archive` exports `paginateArchive`, the year-grouped page shape the home
  page and `archive/[page]` both build from, and `stock/date` exports `formatDate`.

The home page's canonical and `og:url` are `origin + '/'`. Its head title is the site's name
alone on both branches, so a `home` page's own title shows only as its heading.

## Feeds, sitemap, robots

- Feeds: `feed.xml/+server.ts` re-exports `rssFeed` as `GET` from `@glw907/cairn-cms/stock/feed`,
  and `feed.json/+server.ts` re-exports `jsonFeed`. By hand, map `posts.all()` to `FeedItem`s (render bodies with an origin-prefixing link resolver from
  `createLinkResolver(site)`), return `buildRssResponse(channel, items)` or `buildJsonFeedResponse`, and set
  `feeds` in the config so entry heads link them.
- Calendar feed: a `+server.ts` `GET` returns `buildICalendarResponse({ name, productId, events })`.
  Pass one event per occurrence. A date is a `YYYY-MM-DD` string, and an all-day `end` is the last
  day, inclusive. A timed event takes a UTC `Date`, so turn a wall time and its zone into that
  instant yourself, and write each repeat as its own event. Keep a cancelled occurrence in the feed
  with `status: 'cancelled'` so subscribers' copies update, and open its summary with "Cancelled:",
  since some apps ignore the status. The charset note below applies.
- Sitemap: `sitemap.xml/+server.ts` re-exports `sitemapXml` as `GET` from `stock/sitemap`. By hand, `buildSitemapResponse(urls)`; `buildSitemapView(site, buildSiteDescriptors(cairn), origin, extraRoutes)`
  takes `lastmod` from `updated` then `date`, skips `noindex` entries, and adds non-entry pages.
- Robots: `robots.txt/+server.ts` re-exports `robotsTxt` as `GET` from `stock/robots`. By hand, `buildRobotsResponse({ sitemapUrl, disallow: ['/admin'], posture })`. Pass the adapter's
  `aiPosture` as `posture` (`references/tidy-and-ai-posture.md`).
- `noindex` entries stay out of the sitemap but still appear in feeds; filter feed items with
  `readSeoFields`.
- The helpers' `; charset=utf-8` holds only on a Worker-rendered route. A prerendered route's
  `Content-Type` comes from Cloudflare's asset layer, which derives it from the file extension and
  documents no charset ([static asset headers](https://developers.cloudflare.com/workers/static-assets/headers/)).

A calendar feed route:

```ts
import { buildICalendarResponse } from '@glw907/cairn-cms/delivery';

export function GET(): Response {
  return buildICalendarResponse({
    name: 'Site events',
    productId: '-//Example//Events//EN',
    events: [
      { uid: 'field-day-2027-06-05@example.com', summary: 'Field day', start: '2027-06-05' },
      { uid: 'meeting-2027-06-09@example.com', summary: 'Cancelled: Meeting', start: new Date('2027-06-09T01:00:00Z'), status: 'cancelled' },
    ],
  });
}
```

A second concept in the feed: `feedItemsFrom`, from `@glw907/cairn-cms/stock/feed-items`, reads `posts`
only, takes no concept option, and throws when `posts` is absent. To feed another routable concept, such as
`guides`, write a feed module of the site's own that maps it by hand into the same `FeedItem` shape and merges
the lists, and point both feed routes at it:

<!-- snippet-check-skip: continues a site feed module, which imports site, siteMeta, render, and resolveMedia -->
```ts
export async function buildFeedItems(): Promise<FeedItem[]> {
  const source = { site, origin: siteMeta.origin, render: cairn.rendering.render, resolveMedia };
  const guides = site.concept('guides');
  const toPermalink = createLinkResolver(site);
  const absoluteMedia: MediaResolve = (ref) => {
    const url = resolveMedia(ref);
    return url === undefined ? undefined : new URL(url, siteMeta.origin).href;
  };
  const guideItems: FeedItem[] = await Promise.all(
    guides.all().map(async (g) => ({
      title: g.title,
      url: siteMeta.origin + g.permalink,
      date: g.date,
      summary: g.excerpt,
      contentHtml: await source.render({
        body: guides.byId(g.id)!.body,
        resolveLink: (ref) => siteMeta.origin + toPermalink(ref),
        resolveMedia: absoluteMedia,
        resolveFragment: createFragmentResolver(site),
      }),
      tags: g.tags,
    })),
  );
  const items = [...(await feedItemsFrom(source)), ...guideItems];
  return items.sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
}
```

## Archive, tag pages, other heads

- Archive: `all()` is already sorted (dated newest first). A paginated route whose `entries` can be
  empty needs a `handleUnseenRoutes` exemption by route id in `vite.config.ts`, or the build fails.
- Tag page: `entries` from `posts.allTags()`, list with `posts.byTag(tag)`; requires the concept's
  `taxonomy: true` field. Add each tag path to the sitemap.
- Home, archive, tag, and hand-built pages get no head unless the route returns
  `buildSeoMeta({ title, description, canonicalUrl, siteName })` and renders `CairnHead`. The scaffold's
  home (`(site)/+page.server.ts` and `+page.svelte`) is the worked example.

## Editable menu

Declare `editor.nav` on the adapter as a list, `[{ menuName, label, maxDepth }]`. Each menu is edited
at `/admin/nav/<menuName>`, and without the list every `/admin/nav` address 404s. Add each menu
under `menus.<menuName>` in the site config, and read it in a server load with
`readMenu(siteConfig, name, maxDepth)`. Nodes are `{ label, url?, children? }`; a URL starts with
`/`, `#`, `http://`, `https://`, `mailto:`, or `tel:`. A broken node throws the same error as a
malformed site config, with the `conditionId` `config.site-config-invalid`. Its `detail` names the
fault, and its `message` adds the remedy after it.

The scaffold's root `+layout.server.ts` re-exports `layoutLoad` as `load` from `@glw907/cairn-cms/stock/layout`. It
returns `nav` from `menus.primary` two levels deep, `footerNav` from `menus.footer`, `siteName`,
`hasIslands`, and `actions` from `menus.actions`, the menu for call-to-action links such as a Join
button. `actions` is in the layout data only when the menu holds a link, and a theme reads
`page.data.actions`. The template lists `actions` in `editor.nav`, so
the admin edits it at `/admin/nav/actions` and the first save writes the key to `site.config.yaml`.
A menu becomes admin-editable once it joins the list.

## Build failures

| Message | Fix |
|---|---|
| `expected input to be a string or buffer` | Glob needs `query: '?raw'`, `import: 'default'`, `eager: true` |
| `cairn: <n> invalid entries:` then `<concept>/<id>: <field>: <message>` | Fix the line's field, filename, or `cairn:` link, or mark the entry `draft: true` |
| `cairn: <n> invalid frontmatter field(s):` then `<dir>/<id>: <field>: <message>` | Fix the field or mark the entry `draft: true` |
| `cairn: permalink "<p>" resolves to both "<a>" and "<b>"` | Change one slug or permalink |
| `cairn: link target "cairn:<concept>/<id>" not found` | Fix or remove the body link |
| `cairn: no route serves "<address>"` | Add the route for the `'custom'` kind, or set its routing to `'page'` |
| `cairn: conceptEntryLoad("<kind>") names a concept whose routing is not "custom"` | Call it for a `'custom'` kind, or let the catch-all serve the kind |
| Unseen prerenderable route | Exempt it in `handleUnseenRoutes` |
| `<fault>. Correct site.config.yaml; …`, with `conditionId` `config.site-config-invalid` | Fix the menu node or config key that the message names |

A route that exports no `prerender` renders on every request, and `cairn-audit` reports it with the
advisory rule `public-route-prerender`. Export `prerender = true`, or `false` to choose per-request
rendering on purpose.

A request that misses a prerendered page's trailing slash answers 307 from Cloudflare's asset layer,
because the default `assets.html_handling` is `auto-trailing-slash`
([HTML handling](https://developers.cloudflare.com/workers/static-assets/routing/advanced/html-handling/)).
A Worker-rendered route answers SvelteKit's 308 instead.

Serve the build with `npm run preview`, which runs `wrangler dev`, and check that sitemap `loc`s, feed URLs, and canonicals carry the deployed origin.
