# Page plan: Choose an AI posture

Page: `docs/extend/choose-an-ai-posture.md`. Brief: `docs/internal/briefs/extend/choose-an-ai-posture.json`.
Page type: task guide. Status: a kept page with a prior version on disk, redrafted from this plan.
Written 2026-10-12 by the plan step of the docs page chain. The drafter drafts from this plan: it
is the source of the page's order, each section's claim, and each fact's placement. The structural
edit seat reads it before any prose exists. The plan is Google's outline written down (Google
Technical Writing Two, "Organizing large documents",
https://developers.google.com/tech-writing/two/large-docs): the outline is the document's
narrative, and information arrives where it is most relevant to the reader.

Inputs read: the page-inputs record for this page (job, page type, fact ids, claim inventory);
"The page anatomies" and "The introduction" in `docs/internal/docs-register.md`; every fact bullet
named below in `docs/internal/facts/`; the two exemplars (`docs/extend/restrict-admin-access.md`,
`docs/extend/rotate-the-github-app-key.md`) and the rotate page's plan for the plan's own shape;
the prior page `docs/extend/choose-an-ai-posture.md`; the reference entries each link names
(`docs/reference/delivery-data.md` `buildRobots` and `robotsResponse`, `docs/reference/core.md`
`defineAdapter`, `docs/reference/cli-cairn-doctor.md` "The checks", `docs/reference/site-facts.md`
"Who writes it and who verifies it"); `docs/extend/debug-your-site.md` "A stale `site-facts.json`
passes the build"; `docs/extend/scaffolded-site-files.md` "Endpoints at the root"; and the code the
facts cite (`templates/waymark/src/routes/robots.txt/+server.ts`,
`templates/waymark/src/theme/cairn.config.ts:150-162`,
`templates/waymark/src/content/.cairn/site-facts.json`,
`packages/create-cairn-site/src/substitute.mjs:270-292`, `src/lib/vite/internal.ts:301-313,476-497`,
`src/lib/diagnostics/conditions.ts:134-141`, `tool/internal/doctor/report.go:25-56`,
`tool/internal/doctor/check_posture.go:200-234`, and the transcript fixture
`packages/create-cairn-site/test/fixtures/transcripts/04-doctor-report.txt`).

Headings in this plan's section list are the page's headings, verbatim. A claim inventory `section`
names one of them. The introduction is the untitled text under the H1 and is named `Introduction`.

## What the page argues

A site's stance toward AI training crawlers travels through three places before a crawler can read
it: the adapter declares it, the robots route passes it to `robotsResponse`, and the deployed,
prerendered file serves it. Each place can drop the stance with no error, so the page's spine is
that chain followed in order, then proved from the far end: the served file and `cairn doctor`'s
comparison of what the site declares with what the origin serves. Declining is stated throughout
as a request that named crawlers say they honor, never as a block.

The prior page left out one link in the chain. The doctor reads the declared posture from
`src/content/.cairn/site-facts.json`, and a committed file that no longer matches the adapter fails
the build (`f:eqlssz`). A reader who sets `aiPosture` on a scaffolded site, which ships that file
without the member, meets a failing build with no step on the page to fix it. The plan adds the
regeneration step to "Set the posture on the adapter" and three container facts to carry it.

### The order, argued

Each section holds what the next one depends on.

1. **The introduction frames the chain** and states that declining is a request. The reader needs
   the three places before the first step, or a declared posture that never reaches the file reads
   as a bug rather than a missing pass-through. The setup command asked this question already, so
   the introduction also names who comes here: a reader changing that answer, a reader who skipped
   it, and a reader whose robots route was wired by hand.
2. **Before you begin** names the robots route, a deployed site whose origin resolves, and the
   `cairn` command. The prior page had no preconditions section, which the anatomy's item 2
   requires, and two of the three are inputs the verification reads.
3. **Choose a posture** comes before any edit, because the edit is the choice written down. It is
   the page's one explanation section, and it carries only what a reader needs to choose: what each
   state adds to the file, that declining leaves search alone, and that declining is a request.
   The crawler table's operators and the assistants that skip robots.txt are the behavior's
   limits, which the anatomy sends to the reference entry.
4. **Set the posture on the adapter** comes next, since the route reads the adapter's member and
   has nothing to pass until it exists. The setup-command fork sits here, not in the route
   section where the prior page put it, because the setup command writes the adapter, not the
   route. The `site-facts.json` regeneration follows the edit in the same list, since the build
   that deploys the posture fails without it.
5. **Pass the posture to the robots route** follows the declaration it reads. For a scaffolded
   site it is a confirmation, and for a hand-wired route it is the one code edit beyond the
   adapter, with the `CairnAdapter` cast the page-inputs step filed as friction.
6. **Verify the served file** opens on the prerender, which is why a deploy precedes every check,
   then reads the file and runs the doctor. The doctor check is named by the line the reader sees,
   because the plain report prints the condition's title, never the check id (`f:t74sun`).
7. **Resolve a check that does not pass** is the anatomy's failure-path slot. It takes both
   non-passing results the doctor gives this check, the warning and `UNCHECKED`, since the second
   is the likelier first result on a site whose `site-facts.json` or origin is missing. The
   managed `robots.txt` is the last diagnostic check, because it applies only when the site's own
   chain holds.
8. **See also** closes the page, per the anatomy.

### Departures from the prior page, with the reason for each

- "Before you begin" is new (anatomy item 2). The prior introduction's assumption sentence about
  the scaffold's robots route moves into it as a precondition.
- The two `create-cairn-site` claims (`f:wyrn4z`, `f:m4q02w`) move from "Pass the posture to the
  robots route" to "Set the posture on the adapter", where the thing the setup command writes
  lives.
- The `site-facts.json` regeneration step is new (`f:eqlssz`, `f:z61ibp`, `f:ve30i2`).
- The `UNCHECKED` cases move from Verify's step 4 into the failure section, which is renamed from
  "Resolve a posture warning" to "Resolve a check that does not pass" to hold them. No page links
  an anchor on this page (only `docs/extend/scaffolded-site-files.md:358` and
  `docs/extend/README.md:13` link the page itself), so every heading is free.
- Four claims leave the page for the `buildRobots` entry, which states each (opened and confirmed):
  the assistants exempt from robots.txt (`f:87pdbt`), the fixed table with no side door
  (`f:po5wx7`), and `robotsResponse`'s content type (`f:fd7rln`, scoped). The operator-by-operator
  honoring record (`f:s62pyb`'s middle) stays behind a link; its search-crawler exclusion stays on
  the page, where it answers the decliner's first question.
- The route snippet gains `import type { CairnAdapter } from '@glw907/cairn-cms';` and passes
  `(cairn as CairnAdapter).aiPosture`, matching the scaffold. The prior snippet's bare
  `cairn.aiPosture` is a type error on a site that leaves the member unset (`f:1ij5h5`).

### Exemplar takes, and where each lands

- **Restrict admin access.** The adapter-then-route order, one declaration followed by the seam
  that reads it ("Pass the map to the adapter and the guard"), lands as "Set the posture on the
  adapter" then "Pass the posture to the robots route". Its "Resolve a refusal" shape, numbered
  diagnostic checks that each name what to look at, lands as "Resolve a check that does not pass".
  Left behind: its deploy section, since this page's one deploy is Verify's step 1.
- **Rotate the GitHub App key.** Its introduction states the model, the order, and the limit before
  any step, and names each reader's wrong-place page; this introduction does the same for the
  chain and the request-not-block limit. Its Verify states what each signal proves, which lands as
  the doctor step's sentence on what the check compares. Left behind: its recovery subsections,
  since this page has no irreversible step.

## The introduction, in Google's three parts

No heading. It opens on a statement, never an imperative, and frames the page from above before
the contract (register, "The introduction"). Two short paragraphs, then the scope sentence. The
intro-framing step reasons the final wording. Content items, in order:

1. **What the document covers, framed from above.** A cairn site states its stance toward AI
   training crawlers in the `robots.txt` its robots route serves: it declines them, invites them,
   or states no preference (`f:m2v7qd`). The stance starts as the adapter's `aiPosture` member,
   reaches the file only when the robots route passes it to `robotsResponse` (`f:rh0xv5`), and
   reaches crawlers only once the build carrying it deploys (`f:8k9xwm`). Declining is a request,
   which only crawlers whose operators honor `robots.txt` follow (`f:8phnr7`). The contract
   sentence, inside the framing: choose the posture, carry it through the adapter and the robots
   route to the served file, and confirm with `cairn doctor` that the origin serves what the site
   declares.
2. **Who the page is for, and why they arrive.** The reader is a Svelte-fluent developer running a
   cairn site. `create-cairn-site` asked for this stance during setup (`f:wyrn4z`), so the readers
   are one who wants to change or confirm that answer, one who skipped it, and one whose robots
   route was wired by hand. Name each reason in a clause, with no invented scenario.
3. **Prior knowledge.** A `robots.txt` file's `User-agent` and `Disallow` lines, and a SvelteKit
   `+server.ts` route. State it in one sentence; the Content Signals syntax is not assumed, since
   "Choose a posture" shows each line.
4. **What the page does not cover, with where it lives.** Blocking a crawler's fetch outright,
   which `robots.txt` cannot do (`f:8phnr7`, cited again). The crawler table's full contents and
   the line order of every output, which the `buildRobots` entry at
   `docs/reference/delivery-data.md#buildrobots` holds. This sentence may name the page, since scope
   has no subject-first form.

## Sections, in order

Each entry carries five parts. The heading is the page's heading. **First sentence** is the one
sentence a reader takes from the section and the section's first sentence on the page: its claim is
fixed here, its wording may move to the register's voice, and a task-section sentence stays under
26 words. **Facts** lists the ids it draws on, and "cited again" marks a fact whose primary home is
another section. The content and steps follow, then **Hand-off**, quoted where its wording is
fixed.

### Before you begin

**First sentence:** Setting the posture needs the robots route, a deployed site whose origin
resolves, and the `cairn` command for the final check.

**Facts:** `f:gnlib7` (the route's path and prerender). Cited again: `f:b970xo`, `f:t74sun`.

A bulleted list of preconditions, each with a link to what produces it (anatomy item 2):

- A robots route at `src/routes/robots.txt/+server.ts` that calls `robotsResponse`. The scaffold
  writes a prerendered one (`f:gnlib7`); a hand-wired site's route is described at
  `docs/reference/delivery-data.md#robotsresponse` (opened and confirmed: the entry shows a route
  that returns `robotsResponse` with `sitemapUrl` and `disallow`).
- A deployed site whose `PUBLIC_ORIGIN` resolves, since the doctor fetches `/robots.txt` from that
  origin and reports `UNCHECKED` without it (`f:b970xo`). Link
  `docs/reference/cli-cairn-doctor.md#what-it-reads` (opened and confirmed: it names the one GET
  of the declared origin's `/robots.txt` and when it is skipped).
- The `cairn` command, whose `doctor` subcommand the verification runs from the site's directory
  (`f:t74sun`); link `docs/reference/cli-cairn-doctor.md`.

**Hand-off (no-claim):** "With those in place, the first decision is which posture the site
states."

### Choose a posture

**First sentence:** The posture is the adapter's optional `aiPosture` member, and each of its three
states writes a different `robots.txt`.

**Facts:** `f:m2v7qd`, `f:vmphgq`, `f:qgtfu6`, `f:2edxez`, `f:ibespi`, `f:s62pyb` (scoped: the
search-crawler exclusion and the pointer to the table), `f:8phnr7`.

The anatomy's one explanation section, opened by the first sentence above, which ties it to the
task. Content, in order:

- A three-item bulleted list, one item per state, each naming what it adds after `User-agent: *`:
  - `'decline'` adds `Content-Signal: ai-train=no` and one `User-agent` group with `Disallow: /`
    for each token in the engine's training-crawler table (`f:vmphgq`).
  - `'invite'` adds `Content-Signal: search=yes, ai-train=yes` and nothing else, because no
    `robots.txt` directive grants a crawler access (`f:qgtfu6`).
  - Unset, the default, adds neither, so the file is byte-identical to a site that never declared
    a posture (`f:2edxez`, `f:m2v7qd`).
- One short paragraph on what declining leaves alone, the decliner's first question: the
  `ai-train=no` line leaves the `search` key unset, which Cloudflare's Content Signals Policy
  (https://blog.cloudflare.com/content-signals-policy/) reads as no preference (`f:ibespi`), and
  the table leaves out search crawlers such as Googlebot (`f:s62pyb`). Link the `buildRobots` entry
  (`docs/reference/delivery-data.md#buildrobots`) for the table's seven tokens and which operators
  promise to honor the file (opened and confirmed: the entry lists the seven groups and the
  four-of-seven honoring record).
- One sentence on the limit the job requires: a `robots.txt` file cannot block a fetch, so
  `'decline'` reaches only crawlers whose operators honor it (`f:8phnr7`).

**Hand-off (no-claim):** none needed; the next section's first sentence picks up the member. The
section ends on the limit sentence.

### Set the posture on the adapter

**First sentence:** The posture is set once, as the `aiPosture` member of the adapter that
`src/theme/cairn.config.ts` exports as `cairn`.

**Facts:** `f:gnlib7` (the adapter's file and export, left unset on purpose), `f:hkh101`,
`f:3rb362` (scoped to the root-barrel `defineAdapter` import), `f:wyrn4z`, `f:m4q02w` (scoped to
the adapter write), `f:eqlssz` (added), `f:z61ibp` (added), `f:ve30i2` (added, scoped to
`aiPosture`). Cited again: `f:m2v7qd`.

Content, in order:

- The setup-command fork, one or two sentences before the steps: `create-cairn-site`, the setup
  command, wrote `aiPosture: 'decline'` or `aiPosture: 'invite'` into this file for a reader who
  answered either, and left the file untouched for no preference (`f:wyrn4z`, `f:m4q02w`). The
  scaffold otherwise leaves the member unset on purpose (`f:gnlib7`). A reader keeping the setup
  answer skips step 1 and still runs steps 2 and 3.
- **Lead-in (no-claim):** "To set the posture, follow these steps:"
- A numbered list:
  1. In `src/theme/cairn.config.ts`, add `aiPosture` with the chosen value to the `defineAdapter`
     call, or remove the member to state no preference (`f:m2v7qd`). After the step, the snippet,
     kept with its `snippet-check-skip` marker since it elides the required groups:
     `import { defineAdapter } from '@glw907/cairn-cms';` then
     `export const cairn = defineAdapter({ /* content, backend, email, and rendering stay as the scaffold wrote them */ aiPosture: 'decline' });`
     (`f:3rb362`). One sentence after it: the member is optional, and
     `docs/reference/core.md#defineadapter` lists it beside the four required groups (`f:hkh101`;
     opened and confirmed: the entry names `content`, `backend`, `email`, and `rendering` as
     required and `aiPosture` as optional).
  2. In the directory that holds `vite.config.ts`, run `npx cairn-manifest` (`f:z61ibp`). One
     clause: it rewrites `src/content/.cairn/site-facts.json`, which records the posture
     (`f:ve30i2`) and which a build fails on when it no longer matches the adapter (`f:eqlssz`).
  3. In the site's repository, commit `src/theme/cairn.config.ts` and the regenerated
     `site-facts.json` (`f:z61ibp`, the fix the build error names).

**Hand-off (no-claim):** "The next section connects that declaration to the robots route."

### Pass the posture to the robots route

**First sentence:** Declaring `aiPosture` changes no output on its own, because `robotsResponse`
reads the posture only from the `posture` option the route passes.

**Facts:** `f:rh0xv5`, `f:1ij5h5`, `f:gnlib7` (the route snippet), `f:3rb362` (scoped to the
`/delivery` import), `f:0elmiu`.

Content, in order:

- One sentence for a scaffolded site: its route already passes the adapter's `aiPosture` as the
  `posture` option, so it needs no edit (`f:1ij5h5`). The setup command's answer therefore reaches
  the route with no route change (`f:m4q02w`, cited again, its route clause).
- One step, a single bulleted item, for a hand-wired route: in `src/routes/robots.txt/+server.ts`,
  pass the adapter's `aiPosture` as the `posture` option, cast through `CairnAdapter`. The snippet,
  as the scaffold writes it (`f:gnlib7`, `f:1ij5h5`, `f:3rb362`):
  `import type { RequestHandler } from './$types';`, `import { robotsResponse } from '@glw907/cairn-cms/delivery';`,
  `import type { CairnAdapter } from '@glw907/cairn-cms';`, `import { siteMeta } from '#chassis/content.js';`,
  `import { cairn } from '#theme/cairn.config.js';`, `export const prerender = true;`, and a `GET`
  returning `robotsResponse({ sitemapUrl: siteMeta.origin + '/sitemap.xml', disallow: ['/admin'], posture: (cairn as CairnAdapter).aiPosture })`.
  The snippet carries no comment block; the cast's reason goes in the prose.
- One sentence after the snippet on the cast: `defineAdapter` returns the exact literal it was
  given, so on a site that leaves `aiPosture` unset the member is absent from `cairn`'s type, and
  the cast reads it as optional (`f:1ij5h5`).
- One sentence on `disallow: ['/admin']`: it keeps a crawler from indexing the sign-in page, and it
  emits the same way under every posture (`f:0elmiu`; the second clause cites `f:6g7mpp`).

**Hand-off (no-claim):** "With the declaration and the route in place, the deployed file is what to
check."

### Verify the served file

**First sentence:** The robots route is prerendered, so the served file carries a new posture only
after the build carrying it deploys.

**Facts:** `f:8k9xwm`, `f:6g7mpp`, `f:fd7rln` (scoped to the pass-through), `f:t74sun` (scoped to
the report's line form), `f:65atya` (the comparison and the unset case).

Content:

- **Lead-in (no-claim):** "To confirm that the served file carries the declared posture, follow
  these steps:"
- A numbered list (anatomy item 4):
  1. Deploy the site, so the build carrying the change serves the new file (`f:8k9xwm`). Name no
     deploy mechanism; no fact in this plan states one.
  2. From the deployed site, fetch `/robots.txt` (`f:6g7mpp`).
  3. In that file, confirm that the lines after `User-agent: *` match the posture (`f:6g7mpp`).
     A nested three-item list gives each expected shape:
     - No posture: `User-agent: *`, `Allow: /`, `Disallow: /admin`, and the `Sitemap` line, with no
       `Content-Signal` line.
     - `'invite'`: the same, with `Content-Signal: search=yes, ai-train=yes` directly after
       `User-agent: *`.
     - `'decline'`: `Content-Signal: ai-train=no` directly after `User-agent: *`, and before the
       `Sitemap` line one `User-agent` group with `Disallow: /` per token in the table.
     One sentence after the list: `robotsResponse` passes the posture to `buildRobots` unchanged,
     so the `buildRobots` entry shows the complete declining file (`f:fd7rln`, `f:6g7mpp`).
  4. In the site's directory, run `cairn doctor` (`f:t74sun`).
  5. In the report, confirm that the line titled `The stated AI posture is not the served one`
     starts with `PASS`. One sentence after the step: each report line prints its condition's
     title, not the check id `ai.posture-effective`, so a passing line carries that failure-worded
     title (`f:t74sun`; friction filed). One sentence: the check compares the `/robots.txt` the
     public origin serves with the posture declared in `src/content/.cairn/site-facts.json`, and
     an unset posture passes whatever the file carries (`f:65atya`).

**Hand-off (no-claim):** "A check that does not pass leads to the next section."

### Resolve a check that does not pass

**First sentence:** A failing posture check is the `ai.posture-not-effective` warning, and an
`UNCHECKED` one could not read one of its inputs.

The second sentence names what the reader sees: the report's line under the title `The stated AI
posture is not the served one` starts with `FAIL`, and a block after the lines repeats the title
with a why, a fix, and a docs URL (`f:t74sun`).

**Facts:** `f:65atya` (the warning's meaning and its first two checks), `f:tno8hh`, `f:2d4crp`,
`f:k4p9ws`, `f:b970xo`. Cited again: `f:t74sun`, `f:z61ibp`.

Content, in order:

- One sentence on the warning's meaning: the served file carries nothing consistent with the
  declared posture, or carries the other posture's directives (`f:65atya`).
- **Lead-in (no-claim):** "To find why the served posture differs from the declared one, follow
  these steps:"
- A numbered list of ordered diagnostic checks (anatomy item 5):
  1. In the robots route, check that `robotsResponse` receives the adapter's `aiPosture` as its
     `posture` option (`f:65atya`).
  2. Check that the build carrying that route and posture has deployed (`f:65atya`).
  3. If both hold, check for a managed layer ahead of the origin. Cloudflare's managed
     `robots.txt`, when enabled, prepends its own content, including its own `Content-Signal`
     line, to the origin's file in one response (`f:tno8hh`); link
     https://developers.cloudflare.com/bots/additional-configurations/managed-robots-txt/. The
     zone's `robots.txt` and AI Crawl Control settings are where to look (`f:2d4crp`). Name no
     dashboard navigation (vendor specifics get a link).
- A short paragraph, or a two-item bulleted list after a one-sentence lead, for `UNCHECKED`:
  - With the detail `needs engine 0.97.0 or later, and one build`, `site-facts.json` is absent
    (`f:k4p9ws`); steps 2 and 3 of "Set the posture on the adapter" write and commit it, and the
    file comes from `npx cairn-manifest` (`f:z61ibp`), not from the build. State that by naming
    the steps, never by restating them.
  - With a fetch reason as the detail, no origin resolved or the fetch of the origin's
    `/robots.txt` failed (`f:b970xo`); the precondition in "Before you begin" names what the check
    needs.
- One closing sentence pointing at the recovery surface (anatomy item 5):
  `docs/extend/debug-your-site.md#a-stale-site-factsjson-passes-the-build` for a `site-facts.json`
  that the build reports current but that does not match the adapter (opened and confirmed: the
  section names `aiPosture` among the adapter changes that need the file regenerated).

**Hand-off:** none; See also closes the page.

## Ending

### See also

The anatomy's item 6: related how-to guides, concept pages, and the limitations the page leaves
out, with the recovery link (`docs/extend/debug-your-site.md`) not repeated.

**Lead-in (no-claim):** "The following pages cover the entries and tasks this page links:"

A bulleted list, each item's link text naming its destination:

- `docs/reference/delivery-data.md#buildrobots`, the crawler table, its honoring record, the
  assistants that skip `robots.txt`, and the complete output (the limits this page leaves out).
- `docs/reference/delivery-data.md#robotsresponse`, the responder the route calls.
- `docs/reference/cli-cairn-doctor.md#the-checks`, the posture check's row.
- `docs/reference/site-facts.md`, the file the doctor reads the declared posture from.
- `docs/extend/scaffolded-site-files.md`, where the robots route sits in the scaffold.

Do not link `docs/extend/build-the-public-routes.md`: it is not on disk yet, and relink 93 in
`docs/internal/outlines/extend.json` restores that pointer when the page lands in batch 2b.

## Dispositions, every fact id

`carried` names the section that holds the fact's primary placement. The 26 fact ids the page
inputs named: 23 carried, three of them scoped, and 3 cut as subordinated to a reference entry
opened and confirmed to state them. The plan adds three container facts, each carried.

| Fact | Disposition | Section, or reference and reason |
| --- | --- | --- |
| f:m2v7qd | carried | Choose a posture (the three states); cited again in Introduction and Set the posture on the adapter (leave it out for none) |
| f:rh0xv5 | carried | Pass the posture to the robots route (first sentence); cited again in Introduction |
| f:2edxez | carried | Choose a posture (unset is byte-identical) |
| f:vmphgq | carried | Choose a posture (the decline item) |
| f:qgtfu6 | carried | Choose a posture (the invite item) |
| f:ibespi | carried | Choose a posture (declining leaves `search` unset) |
| f:po5wx7 | cut | Subordinated to `docs/reference/delivery-data.md#buildrobots`, which states that the table is fixed, no option declines a crawler outside it, and `disallow` cannot stand in (opened and confirmed). A limit, which the anatomy sends to the reference entry |
| f:6g7mpp | carried | Verify the served file (step 3's three shapes and the complete-file link); cited again in Pass the posture to the robots route (`Disallow: /admin` under every posture) |
| f:s62pyb | carried (scoped) | Choose a posture (search crawlers left out; the link to the table). The operator-by-operator honoring record stays behind the link to `docs/reference/delivery-data.md#buildrobots`, which states it |
| f:8phnr7 | carried | Choose a posture (a request, not a block); cited again in Introduction (twice: the framing and the scope) |
| f:87pdbt | cut | Subordinated to `docs/reference/delivery-data.md#buildrobots`, which names `ChatGPT-User` and `Perplexity-User` as exempt by their operators' design (opened and confirmed). A limit of the behavior; See also's `buildRobots` item names it |
| f:fd7rln | carried (scoped) | Verify the served file (`robotsResponse` passes the posture unchanged). The content-type clause and the import map stay with `docs/reference/delivery-data.md#robotsresponse`, which states the content type |
| f:gnlib7 | carried | Set the posture on the adapter (the file, the export, unset on purpose); cited again in Before you begin (the route) and Pass the posture to the robots route (the snippet) |
| f:1ij5h5 | carried | Pass the posture to the robots route (the scaffold's route needs no edit; the cast) |
| f:65atya | carried | Resolve a check that does not pass (the warning and its first two checks); cited again in Verify the served file (what the check compares) |
| f:k4p9ws | carried | Resolve a check that does not pass (the absent-file detail) |
| f:b970xo | carried | Resolve a check that does not pass (the fetch-reason detail); cited again in Before you begin |
| f:tno8hh | carried | Resolve a check that does not pass (check 3) |
| f:hkh101 | carried | Set the posture on the adapter (optional beside four required groups) |
| f:3rb362 | carried (scoped) | Set the posture on the adapter (root-barrel `defineAdapter`); cited again in Pass the posture to the robots route (the `/delivery` import). Its admin-mount and runtime clauses are not used |
| f:wyrn4z | carried | Set the posture on the adapter (the setup command's question); cited again in Introduction |
| f:m4q02w | carried | Set the posture on the adapter (the answer written into the adapter); cited again in Pass the posture to the robots route (its route clause) |
| f:8k9xwm | carried | Verify the served file (first sentence and step 1); cited again in Introduction |
| f:0elmiu | carried | Pass the posture to the robots route (why `disallow: ['/admin']`) |
| f:t74sun | carried (scoped) | Verify the served file (steps 4 and 5: the report prints the condition's title, never the id). The worked example's other lines are not used; cited again in Before you begin and Resolve a check that does not pass |
| f:2d4crp | carried | Resolve a check that does not pass (check 3, the zone's settings) |
| f:eqlssz | carried (added) | Set the posture on the adapter (step 2: a stale file fails the build) |
| f:z61ibp | carried (added) | Set the posture on the adapter (steps 2 and 3: `npx cairn-manifest` from the `vite.config.ts` directory, then commit); cited again in Resolve a check that does not pass |
| f:ve30i2 | carried (added, scoped) | Set the posture on the adapter (step 2: the file records `aiPosture`). Its other fields are not used |

The page-inputs claim inventory's 39 rows are disposed by the fact they cite, as the table records.
Two rows move section: the setup command's two claims to "Set the posture on the adapter", and the
three `UNCHECKED` and warning rows from "Resolve a posture warning" and "Verify the served file" to
"Resolve a check that does not pass". The row tagged `f:po5wx7` ("carry only if the drafter needs
it") is cut, since no step needs it.

## Friction filed

The page-inputs step filed one entry on 2026-10-12 (reading an optional adapter member off
`defineAdapter`'s result needs a cast; `f:1ij5h5`, `f:gnlib7`), and this plan does not refile it.
This plan filed three entries in `docs/internal/docs-friction-log.md` on 2026-10-12, none blocking
the page:

1. The setup command writes `aiPosture` into `cairn.config.ts` but leaves the template's
   `site-facts.json` without it, so a site scaffolded with a posture appears to start with a stale
   file that fails its build.
2. The plain `cairn doctor` report prints each check under its condition's failure-worded title,
   so a passing posture check reads `PASS  The stated AI posture is not the served one`, and the
   check id `ai.posture-effective` never appears.
3. The absent-`site-facts.json` detail says `one build`, but a build never writes the file; only
   `npx cairn-manifest` does.

## Cross-page notes

- `docs/extend/debug-your-site.md` already names `aiPosture` among the adapter changes that need
  `site-facts.json` regenerated. This page links that section from the failure path and adds the
  regeneration as a step; it does not edit that page.
- The condition's docs URL points at `is-it-working.md#make-the-stated-ai-posture-effective` under
  the admin track, which is not on disk in this worktree. This page does not link it.

## Drafting constraints

- Declining is a request, never enforcement: never write "block", "prevent", or "stop" for what
  `'decline'` does to a crawler.
- Never say whether the setup command updates `site-facts.json`, and never say a scaffolded site
  needs no regeneration; steps 2 and 3 of "Set the posture on the adapter" apply to every reader
  (friction entry 1).
- Never present `ai.posture-effective` as text the plain report prints; name the line by its title
  and the check id once, as the id the reference table uses (friction entry 2).
- Never say a build writes `site-facts.json` (friction entry 3); name `npx cairn-manifest`.
- Never say what Cloudflare's managed `robots.txt` declares in its `Content-Signal` line; no fact
  states its values. Name no dashboard navigation.
- Name no deploy mechanism (push, build trigger, or command); no fact in this plan states one.
- Never list the seven crawler tokens on the page; the `buildRobots` entry holds them.
- The route snippet is the scaffold's, with the `CairnAdapter` cast; never the bare
  `cairn.aiPosture`.
- `create-cairn-site` on first mention, then the setup command (register, "Names").
- Every section opens on the first sentence decided above. Each step names its location before its
  action and holds one action, a conditional step states its condition first, and a procedure of
  one step is a single bulleted item. A reference names its target by heading, never by position.
