# Framing record: Choose an AI posture

Agent-facing; drives the introduction of `docs/extend/choose-an-ai-posture.md` only; the body follows the page plan.

## Who arrives, from where, and why

The setup command's output names no docs page for the posture: its question carries only a
one-line hint per option (`packages/create-cairn-site/src/prompts.mjs:23-27`). No reader arrives
straight from setup. Every reader below comes later, through an index, a link, or a search.

1. **The developer revisiting the setup answer.**
   - Who: a Svelte-fluent developer on a site `create-cairn-site` scaffolded, who answered
     decline or invite at setup (`f:wyrn4z`).
   - From: the "Public site" group in `docs/extend/README.md`, or "Endpoints at the root" in
     `docs/extend/scaffolded-site-files.md`, which says this page sets the robots route's
     `posture` option.
   - Came for: to confirm the answer reached the file crawlers read, or to change it.
   - Knows: the scaffold's layout, SvelteKit routes, and the answer they gave (the prompt's
     hints: "asks AI training crawlers to stay away", "states they are welcome").
   - Lacks: that the answer lives as `aiPosture` in `src/theme/cairn.config.ts` (`f:m4q02w`);
     that the scaffold's route already passes it (`f:1ij5h5`); that `site-facts.json` must be
     regenerated and committed or the build fails (`f:eqlssz`, `f:z61ibp`); that the route is
     prerendered, so a change waits on a deploy (`f:8k9xwm`); and the doctor check that proves
     the result (`f:65atya`).
2. **The developer on the default, now choosing.**
   - Who: a developer whose site took no preference, by the prompt's default or `--yes`
     (`f:wyrn4z`, `f:m4q02w`), or who inherited such a site.
   - From: the same index group and scaffold-files link, or a search on `robots.txt` and AI
     crawlers.
   - Came for: what each choice writes, and what declining achieves.
   - Knows: a `robots.txt` file's `User-agent` and `Disallow` lines.
   - Lacks: what each state adds to the file (`f:vmphgq`, `f:qgtfu6`, `f:2edxez`); that the
     engine supplies the crawler list (`f:s62pyb`); that declining leaves search alone
     (`f:ibespi`); that declining is a request (`f:8phnr7`); and that the default they hold is a
     deliberate one, not an omission (`f:p5bu3s`). The plan calls this reader "one who skipped
     it". The framing drops "skipped": no preference is a stated answer, and itself a legitimate
     choice (`f:p5bu3s`).
3. **The developer with a hand-wired robots route.**
   - Who: a developer whose `src/routes/robots.txt/+server.ts` the current scaffold did not
     write: a site built without the setup command, or a route written from the `robotsResponse`
     reference entry.
   - From: the `AiPosture` row in `docs/reference/core.md`, which says this page "wires the
     posture through a site"; once it lands in batch 2b, `docs/extend/build-the-public-routes.md`
     (outline link "The robots posture option").
   - Came for: the pass-through from the adapter to the route.
   - Knows: their own route and `robotsResponse`.
   - Lacks: that the adapter member alone changes no output (`f:rh0xv5`); the `CairnAdapter` cast
     an unset member needs (`f:1ij5h5`); and the `site-facts.json` regeneration (`f:eqlssz`,
     `f:z61ibp`).
4. **The developer holding a posture line that does not pass.**
   - Who: any of the three above, after a `cairn doctor` run whose posture line reads `FAIL`
     (the `ai.posture-not-effective` warning) or `UNCHECKED` (`f:65atya`, `f:b970xo`,
     `f:k4p9ws`).
   - From: a search on the line's title, `The stated AI posture is not the served one`. Not from
     the report's docs URL, which points at the admin track (friction filed this step).
   - Came for: why the served file disagrees with the declaration.
   - Knows: the report line and its why, fix, and docs block (`f:t74sun`).
   - Lacks: the chain a posture travels (`f:rh0xv5`, `f:8k9xwm`); the layer ahead of the origin
     that can prepend its own file (`f:tno8hh`, `f:2d4crp`); and that an absent
     `site-facts.json` comes from `npx cairn-manifest`, not from a build (`f:z61ibp`).
5. **Wrong place: the reader who wants enforcement.**
   - Who: a developer, usually a decliner, who wants AI crawlers kept from fetching the site, not
     asked to stay away.
   - From: a search on blocking AI crawlers.
   - Lacks: that `robots.txt` cannot block a fetch (`f:8phnr7`).
   - Belongs on: Cloudflare AI Crawl Control, at the zone ahead of the origin, which blocks a named
     crawler with a WAF custom rule (`f:91fein`, filed this step;
     `https://developers.cloudflare.com/ai-crawl-control/features/manage-ai-crawlers/`). The
     neighboring limits, assistants that fetch on a user's behalf (`f:87pdbt`) and crawlers
     outside the table (`f:po5wx7`), belong on the `buildRobots` entry, where the plan sends them;
     the introduction does not name them.
6. **Wrong place: the admin running the default site.**
   - Who: the admin-track reader, a technical non-developer, who sees the posture warning.
   - From: the report's docs URL,
     `https://cairn.pub/docs/admin/is-it-working#make-the-stated-ai-posture-effective`
     (`tool/internal/doctor/report.go:12`, `src/lib/diagnostics/conditions.ts:140`), or a search
     that lands here instead.
   - Belongs on: that admin condition entry, whose remedy for a route-level cause is to ask a
     developer. The page is not on disk in this worktree, so the introduction neither names nor
     links it (plan, "Cross-page notes").

## Background the page rests on

- **What the posture is, and why cairn carries one.** A site's stance toward AI training crawlers
  is one optional adapter member with three states: `'decline'`, `'invite'`, and unset
  (`f:m2v7qd`, `f:hkh101`). The engine supplies the training-crawler list, each token backed by
  its operator's first-party documentation (`f:s62pyb`), and writes the `Content-Signal` line in
  the syntax of Cloudflare's published Content Signals Policy (`f:ibespi`, `f:vmphgq`,
  `f:qgtfu6`). That is why the stance is a member and not hand-written `robots.txt` lines: the
  site states it in one word, and the engine supplies the crawler list and the syntax.
- **Why the default is unset.** cairn never guesses a stance on a site's behalf. An unset posture
  states nothing, which is itself a legitimate choice (`f:p5bu3s`, filed this step), and its file
  is byte-identical to that of a site that never declared one (`f:2edxez`). The setup command
  defaults to no preference and leaves `cairn.config.ts` as the template wrote it (`f:wyrn4z`,
  `f:m4q02w`). The introduction says this before a page that changes the default, so the reader
  on the default reads it as a choice already made, not a gap.
- **The model: one declaration, one pass-through, one served file.** A site's public endpoints
  are its own SvelteKit routes calling engine responders from `/delivery` (`f:3rb362`). The
  adapter declares the posture, but `robotsResponse` reads only its own `posture` option, so the
  robots route must pass the member through (`f:rh0xv5`). The scaffold's route already does
  (`f:1ij5h5`, `f:gnlib7`). The posture stays a value the site hands the engine, at a route the
  site owns.
- **The far end: the doctor's comparison.** `cairn doctor` reads the declared posture from the
  committed `src/content/.cairn/site-facts.json`, which records `aiPosture` (`f:ve30i2`), and
  compares it with the `/robots.txt` the public origin serves (`f:65atya`). That is why the body
  regenerates `site-facts.json` (`f:eqlssz`, `f:z61ibp`). The introduction names the comparison,
  not the file.
- **Declining asks; enforcement sits at the zone.** A `robots.txt` file cannot block a fetch, so
  `'decline'` reaches only crawlers whose operators honor it (`f:8phnr7`); four of the seven
  operators promise to, which the `buildRobots` entry records (`f:s62pyb`). The layer that can
  refuse a crawler is the zone ahead of the origin, where Cloudflare AI Crawl Control blocks a
  named crawler with a WAF custom rule (`f:91fein`). Inviting is a statement too: no directive
  grants a crawler access, so `'invite'` states a welcome and nothing more (`f:qgtfu6`).
- **SvelteKit.** The robots route is a SvelteKit `+server.ts` endpoint that exports
  `prerender = true`, so the build writes `/robots.txt` as a static file, and a changed posture
  reaches crawlers only once the build carrying it deploys (`f:8k9xwm`, `f:gnlib7`). The
  introduction names the prerender because it explains why verification starts with a deploy.
- **Cloudflare.** It enters three ways. The `Content-Signal` syntax is Cloudflare's published
  policy (`f:ibespi`; body, "Choose a posture"). A zone's managed `robots.txt` can prepend its own
  content ahead of the origin's file (`f:tno8hh`, `f:2d4crp`; body, the failure section). AI
  Crawl Control is where enforcement lives (`f:91fein`; the introduction's scope bound). Where the
  Worker runs is left out on purpose: no step depends on it.
- **GitHub.** Left out on purpose. The page's one repository act is committing `cairn.config.ts`
  and the regenerated `site-facts.json` (`f:z61ibp`), a body step. No fact in the plan states the
  deploy mechanism, so the page names none (plan, "Drafting constraints"), and
  `docs/extend/architecture.md` owns the path from a commit to a deploy.

## Place in the doc set

- **Group.** "Public site" in `docs/extend/README.md`, beside `theme-your-public-site.md`. The
  outline, `docs/internal/outlines/extend.json`, adds `build-the-public-routes`,
  `share-a-draft-preview`, and `act-on-newly-published-entries` to the group, none on disk, and
  lists this page among its three kept pages. `docs/README.md` is not on disk in this worktree.
- **Links in, and why.**
  - `docs/extend/README.md`: the group listing.
  - `docs/extend/scaffolded-site-files.md:358`, "Endpoints at the root": the robots route reads a
    `posture` option this page sets. The arrival for readers 1 and 2.
  - `docs/reference/core.md:1129`, the `AiPosture` row: this page "wires the posture through a
    site". The arrival for reader 3.
  - Planned: `build-the-public-routes` (outline link, batch 2b), whose out-of-scope list sends
    "Choosing the AI posture" here.
  - Not linking in: the `buildRobots`, `robotsResponse`, and `AiPosture` entries in
    `docs/reference/delivery-data.md`, the posture row in `docs/reference/cli-cairn-doctor.md`,
    `docs/reference/site-facts.md`, and `docs/extend/debug-your-site.md`. The doctor's docs URL
    points at the admin track (friction filed this step).
- **Links out.** The plan's steps and See also: the `buildRobots` and `robotsResponse` entries,
  `defineAdapter`, the doctor's checks, the `site-facts.json` contract,
  `docs/extend/scaffolded-site-files.md`, and `docs/extend/debug-your-site.md` for a stale
  `site-facts.json`. The introduction's scope bound adds the `buildRobots` entry and Cloudflare
  AI Crawl Control.
- **What neighbors own, and how the introduction stays fresh.**
  - `docs/extend/architecture.md` owns the engine-and-site boundary in general and the path from
    a commit to a deploy, and opens on what cairn is. The introduction states only the one
    instance of the boundary this page needs: the site states the stance, the engine supplies the
    crawler list and the syntax, and the site's own route carries it.
  - `docs/extend/scaffolded-site-files.md` owns where the robots route sits and what the scaffold
    wrote, and opens on what a scaffolded site arrives as. The introduction does not open on the
    scaffold.
  - `docs/extend/theme-your-public-site.md` opens on what the engine leaves to the site in public
    styling. This page's engine-and-site split differs, and the introduction does not open in
    that frame.
  - The `buildRobots` entry and the `AiPosture` rows in `core.md` and `delivery-data.md` all carry
    the sentence "Declining is a request that named crawlers say they honor, not enforcement."
    The introduction words the limit fresh, from what a decliner can expect, and never repeats
    that sentence.
  - The `buildRobots` entry owns the crawler table, the honoring record, the user-initiated fetch
    exemptions, the fixed table, and every complete output; `docs/extend/debug-your-site.md` owns
    the stale-`site-facts.json` recovery; `docs/reference/site-facts.md` owns the file's contract.

## Intro plan

No heading: the text under the H1. Three paragraphs, then the plan's two bounds sentences. The
opening sentence states the subject from the reader's situation, never the page, and no paragraph
opens on an imperative.

1. **The subject, why it exists, and why the default is unset.** Open on the stance a site's
   `robots.txt` can carry toward AI training crawlers: declining them, inviting them, or stating
   no preference, the default (`f:m2v7qd`). Then why cairn carries it as a posture: the engine
   supplies the training-crawler list, each token documented by its operator (`f:s62pyb`), and
   the `Content-Signal` line in Cloudflare's published syntax (`f:ibespi`), so a site states its
   stance as one adapter member. Then why no preference is the default: cairn never guesses a
   stance on a site's behalf, and an unset posture, itself a legitimate choice, leaves the file
   exactly as it was before the member existed (`f:p5bu3s`, `f:2edxez`). Three or four sentences.
   List no crawler tokens and show no lines; "Choose a posture" does.
2. **Who arrives, and why.** `create-cairn-site` asked for this stance during setup, with no
   preference as its default (`f:wyrn4z`), and wrote a decline or invite answer into the adapter
   (`f:m4q02w`). Then name each reader's reason in a clause, across one or two sentences: a
   developer confirming or changing that answer; one whose site holds the default and is now
   choosing; one whose robots route was written by hand and must pass the member through
   (`f:1ij5h5`); and one whose `cairn doctor` posture line does not pass, which "Resolve a check
   that does not pass" answers (`f:65atya`). Name that section by its heading, never by position.
   No invented scenario, and never call the default "skipped".
3. **The chain, the contract, and the limit.** The model from above: the posture starts as the
   adapter's `aiPosture`, reaches the file only when the robots route passes it to
   `robotsResponse` (`f:rh0xv5`), and reaches crawlers only once the build carrying it deploys,
   since the route is prerendered (`f:8k9xwm`). The contract sentence sits inside that framing:
   the reader chooses a posture, carries it through the adapter and the robots route to the
   served file, and confirms with `cairn doctor` that the origin serves what the site declares
   (`f:65atya`). Close on the limit from the decliner's side: declining asks, and only crawlers
   whose operators honor `robots.txt` follow it (`f:8phnr7`). Claim no silent failure for a
   dropped link: a stale `site-facts.json` fails the build (`f:eqlssz`).

The bounds follow the paragraphs, as the plan's introduction sets them:

- **Prior knowledge**, one sentence: a `robots.txt` file's `User-agent` and `Disallow` lines,
  and a SvelteKit `+server.ts` route. The `Content-Signal` syntax is not assumed, since "Choose a
  posture" shows each line.
- **What the page leaves out**, one sentence, which may name the page: refusing a crawler's fetch
  outright, which belongs to the zone ahead of the origin, where Cloudflare AI Crawl Control does
  it (`f:8phnr7`, `f:91fein`; link
  `https://developers.cloudflare.com/ai-crawl-control/features/manage-ai-crawlers/`, with no
  dashboard navigation); and the crawler table's contents and each output's full line order,
  which the `buildRobots` entry at `docs/reference/delivery-data.md#buildrobots` holds
  (`f:s62pyb`, `f:6g7mpp`). The sentence names the destination only, and does not restate the
  third paragraph's limit.

Wording carried from the plan's "Drafting constraints": never "block", "prevent", or "stop" for
what `'decline'` does; "block" belongs only to what AI Crawl Control does. `create-cairn-site` on
first mention, then "the setup command".

## Departures from the plan's introduction

- **Three paragraphs, not two.** The plan's introduction has no why-it-exists or why-the-default
  material. The register's "frames the page from above" ruling asks for both, and they fill the
  first paragraph (`f:s62pyb`, `f:ibespi`, `f:p5bu3s`, `f:2edxez`).
- **The order changes.** The plan puts the chain and the contract first and the readers second.
  This plan puts the why and the default first, then the readers, then the chain and the
  contract. The default leads straight into the setup command's question and the readers' reasons,
  and the contract reads best as the conclusion of the chain it walks.
- **A fourth reader.** The developer holding a posture line that does not pass (`f:65atya`)
  arrives by search, since the doctor's docs URL routes elsewhere, and the failure section is
  written for them. The plan names three readers.
- **"Skipped" becomes "holds the default".** No preference is a stated answer and a legitimate
  choice (`f:p5bu3s`), so the plan's "one who skipped it" reads as wrong to that reader.
- **The blocking bound gains a destination.** The plan names blocking as out of scope with no
  page for it. The anatomy's first item asks the introduction to name the page a reader in the
  wrong place should read instead, so the bound now names Cloudflare AI Crawl Control
  (`f:91fein`, filed this step).
- **A guard against "silently".** The plan's "What the page argues" says each place can drop the
  stance with no error. A stale `site-facts.json` fails the build (`f:eqlssz`), so the
  introduction claims no silent failure.
