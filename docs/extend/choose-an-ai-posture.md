# Choose an AI posture

A cairn site can declare a stance toward AI training crawlers in the file its robots route serves: it declines them, invites them, or states no preference. The engine supplies the list of training crawlers, each token backed by its operator's first-party documentation, and writes the `Content-Signal` line in the syntax of Cloudflare's published [Content Signals Policy](https://blog.cloudflare.com/content-signals-policy/). A site therefore states its stance as one member of its adapter. No preference is the default because cairn never guesses a stance on a site's behalf. An unset posture is itself a legitimate choice, and it leaves the file byte-identical to that of a site that never declared one.

`create-cairn-site` asks for this stance during setup, with no preference as its default, and writes a decline or invite answer into the adapter. Some developers arrive to confirm that the setup answer reached the served file, or to change it. Others hold the default and are now choosing, or wrote their robots route by hand and must pass the member through it. A developer whose `cairn doctor` posture line does not pass can start at [Resolve a check that does not pass](#resolve-a-check-that-does-not-pass).

The posture starts as the adapter's `aiPosture` member and reaches the file only when the robots route passes it to `robotsResponse`. Because the route is prerendered, the posture reaches crawlers only once the build carrying it deploys. The task is to choose a posture, carry it through the adapter and the robots route to the served file, and confirm with `cairn doctor` that the origin serves what the site declares. Declining is a request, and only crawlers whose operators honor `robots.txt` act on it.

The steps assume familiarity with a `robots.txt` file's `User-agent` and `Disallow` lines and with a SvelteKit `+server.ts` route. This page leaves out refusing a crawler's fetch outright. That control belongs to the zone ahead of the origin, where [Cloudflare AI Crawl Control](https://developers.cloudflare.com/ai-crawl-control/features/manage-ai-crawlers/) can block a named crawler with a WAF custom rule. The crawler table's contents and the full line order of each output belong to the [`buildRobots`](../reference/delivery-data.md#buildrobots) entry.

## Before you begin

Setting the posture needs a robots route, a deployed site whose origin resolves, and the `cairn` CLI for the final check:

- A robots route at `src/routes/robots.txt/+server.ts` that calls `robotsResponse`.
  The scaffold writes a prerendered one, and the [`robotsResponse`](../reference/delivery-data.md#robotsresponse) entry shows one for a hand-wired site.
- A deployed site whose origin resolves, since `cairn doctor` fetches its `/robots.txt` and reports `UNCHECKED` without one.
  [What it reads](../reference/cli-cairn-doctor.md#what-it-reads) in the `cairn doctor` reference describes that fetch.
- The `cairn` CLI, whose `cairn doctor` command runs the final check from the site's directory.
  The [`cairn doctor` reference](../reference/cli-cairn-doctor.md) lists its checks.

With those in place, the first decision is which posture the site states.

## Choose a posture

The posture is the adapter's optional `aiPosture` member, and each of its three states writes a different robots file. Each state writes the following after `User-agent: *`:

- `'decline'` adds `Content-Signal: ai-train=no` and one `User-agent` group with `Disallow: /` for each token in the engine's training-crawler table.
- `'invite'` adds `Content-Signal: search=yes, ai-train=yes` and nothing else, because no `robots.txt` directive grants a crawler access.
- Unset, the default, adds no `Content-Signal` line and no crawler groups, and the file stays byte-identical to that of a site that never declared a posture.

Declining leaves search presence alone. The `ai-train=no` line leaves the `search` key unset, and Cloudflare's Content Signals Policy reads an absent key as no preference. The training-crawler table also leaves out search crawlers. A `robots.txt` file cannot block a fetch, so `'decline'` reaches only crawlers whose operators honor it. The [crawler table's reference entry](../reference/delivery-data.md#buildrobots) lists the table's tokens and records which operators promise to honor the file.

## Set the posture on the adapter

The posture is set once, as the `aiPosture` member of the adapter that `src/theme/cairn.config.ts` exports as `cairn`.

The setup command wrote `aiPosture: 'decline'` or `aiPosture: 'invite'` into this file for a site that answered either. For no preference, it left the member unset. A site keeping its setup answer skips the first step and still runs the other two to regenerate and commit the `site-facts.json` the doctor reads.

To set the posture, follow these steps:

1. In `src/theme/cairn.config.ts`, add `aiPosture` with the chosen value to the `defineAdapter` call.

   To state no preference, remove the member instead.

   <!-- snippet-check-skip: excerpt; the adapter's content, backend, email, and rendering members stay as the scaffold wrote them -->
   ```ts
   import { defineAdapter } from '@glw907/cairn-cms';

   export const cairn = defineAdapter({
     // ...content, backend, email, rendering...
     aiPosture: 'decline',
   });
   ```

   The member is optional, and the [`defineAdapter`](../reference/core.md#defineadapter) entry lists it beside the four groups the adapter requires.

2. In the directory that holds `vite.config.ts`, run `npx cairn-manifest`.

   The command rewrites `src/content/.cairn/site-facts.json`, which records the posture the doctor check compares. A build fails when a present `site-facts.json` no longer matches the adapter.

3. In the site's repository, commit `src/theme/cairn.config.ts` and the regenerated file.

[Pass the posture to the robots route](#pass-the-posture-to-the-robots-route) connects that declaration to the served file.

## Pass the posture to the robots route

Declaring `aiPosture` alone changes no output, because `robotsResponse` reads the posture only from the `posture` option the route passes.

On a scaffolded site, the robots route already passes the adapter's `aiPosture` as the `posture` option and needs no edit.

For a hand-wired route, follow this step:

- In `src/routes/robots.txt/+server.ts`, pass the adapter's `aiPosture` to `robotsResponse` as the `posture` option, cast through `CairnAdapter`.

The scaffold's route reads as follows:

```ts
import type { RequestHandler } from './$types';
import { robotsResponse } from '@glw907/cairn-cms/delivery';
import type { CairnAdapter } from '@glw907/cairn-cms';
import { siteMeta } from '#chassis/content.js';
import { cairn } from '#theme/cairn.config.js';

export const prerender = true;

export const GET: RequestHandler = () =>
  robotsResponse({
    sitemapUrl: siteMeta.origin + '/sitemap.xml',
    disallow: ['/admin'],
    posture: (cairn as CairnAdapter).aiPosture,
  });
```

`defineAdapter` keeps the exact literal type it was declared with. On a site that leaves `aiPosture` unset, the type of `cairn` has no such member, and reading it fails typechecking. The cast to `CairnAdapter` types the member as optional.

The `disallow` entry asks crawlers to skip `/admin`, and it emits the same `Disallow: /admin` line under every posture.

With the declaration and the route in place, the deployed file is what to check.

## Verify the served file

The robots route is prerendered, so the served file carries a new posture only after the build carrying it deploys.

To confirm that the served file carries the declared posture, follow these steps:

1. Deploy the site.
2. From the deployed site, fetch `/robots.txt`.
3. In that file, confirm that the lines after `User-agent: *` match the posture:

   - With no posture, the file holds `User-agent: *`, `Allow: /`, `Disallow: /admin`, and the `Sitemap` line, with no `Content-Signal` line.
   - Under `'invite'`, the only difference is `Content-Signal: search=yes, ai-train=yes` directly after `User-agent: *`.
   - Under `'decline'`, `Content-Signal: ai-train=no` follows `User-agent: *`, and each table token takes its own `User-agent` group with `Disallow: /` before the `Sitemap` line.

   `robotsResponse` passes the posture to `buildRobots` unchanged, so the [`buildRobots`](../reference/delivery-data.md#buildrobots) entry shows the complete declining file.

4. In the site's directory, run `cairn doctor`.
5. In the report, confirm that the AI-posture line starts with `PASS`.

   Each report line prints its check's registry title rather than the check id `ai.posture-effective`. The check compares the `/robots.txt` the public origin serves with the posture declared in `src/content/.cairn/site-facts.json`. An unset posture passes whatever the served file carries.

A check that does not pass leads to [Resolve a check that does not pass](#resolve-a-check-that-does-not-pass).

## Resolve a check that does not pass

A failing `ai.posture-effective` check reports the `ai.posture-not-effective` warning, and an `UNCHECKED` one could not read one of its inputs.

Its report line shows a failing status, and a block after the lines repeats the title with a why, a fix, and a docs URL. The warning means the served file carries nothing consistent with the declared posture, or carries the other posture's directives.

To find why the served posture differs from the declared one, follow these steps:

1. In the robots route, check that the route passes the adapter's `aiPosture` as the `posture` option.
2. Check that the build carrying that route and posture has deployed.
3. If both hold, check for a managed layer ahead of the origin.

   Cloudflare's [managed `robots.txt`](https://developers.cloudflare.com/bots/additional-configurations/managed-robots-txt/), when enabled, prepends its content, including a `Content-Signal` line, to the origin's file in one response. The zone's `robots.txt` and AI Crawl Control settings are where to look.

An `UNCHECKED` result names its missing input in its detail:

- With the detail `needs engine 0.97.0 or later, and one build`, the file `site-facts.json` is absent.
  Despite the detail's wording, a build does not write that file; `npx cairn-manifest` does, in the steps of [Set the posture on the adapter](#set-the-posture-on-the-adapter).
- With a fetch reason as the detail, no origin resolved or the fetch of the origin's `/robots.txt` failed.
  The deployed-site precondition in [Before you begin](#before-you-begin) names what the check needs.

[Debug your site](debug-your-site.md#a-stale-site-factsjson-passes-the-build) covers regenerating a `site-facts.json` that has fallen out of step with an adapter change.

## See also

The following pages cover the entries and tasks this page links:

- The [`buildRobots`](../reference/delivery-data.md#buildrobots) entry records the crawler table, its honoring record, the assistants that skip `robots.txt`, and the complete output.
- The [`robotsResponse`](../reference/delivery-data.md#robotsresponse) entry documents the responder the robots route calls.
- [The checks](../reference/cli-cairn-doctor.md#the-checks) in the `cairn doctor` reference include the posture check's row.
- The [`site-facts.json` reference](../reference/site-facts.md) describes the file the doctor reads the declared posture from.
- [Scaffolded site files](scaffolded-site-files.md) shows where the robots route sits in the scaffold.
- [Cloudflare AI Crawl Control](https://developers.cloudflare.com/ai-crawl-control/features/manage-ai-crawlers/) blocks a named crawler at the zone ahead of the origin.
