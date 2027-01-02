# Research for round `site-features`

This file holds the design detail and the evidence behind `2026-12-30-site-features-spec.md`. It was measured on 2026-12-30 at `2eafb4f33`, the tip of `origin/main`, and the facts marked `0e94de708` at that later tip. The probes ran in a copy of the repo and in a site made from its packed engine, with SvelteKit 3.7.0, Vite 8.4.6, adapter-cloudflare 10.1.0, `cf` 1.4.0, and Pagefind 1.6.0. A line number is a pointer to look near, not a fact to rely on.

Each mechanism carries one label. **Documented** means the tool's docs describe it. **Community** means outside practice describes it. **Assembled** means documented parts are combined in a way nobody documents. **Invented** means it is ours. **Proven** adds that a probe here ran it.

## 1. A made site's dev server is broken on `main`

`npm run dev` answers 500 on every page of a made site, with this error:

```text
virtual:site-config: only stock/site.ts may import it, not …/node_modules/.vite/deps_ssr/site-CnzA7Qm6.js
```

The Cloudflare adapter turns on Vite's pre-bundling of server dependencies. That copies `stock/site.js` into `.vite/deps_ssr/`, and `isStockSiteImporter` in `src/lib/vite/internal.ts` refuses the copy. Adapter 10.0.1 and 10.1.0 both do it. The showcase links the engine by `file:`, so it never shows the fault, and no gate runs `vite dev` on an installed site. No backlog item or open pull request covers it.

| Tried | Result |
| --- | --- |
| Pin the adapter at 10.0.1 | Still 500 |
| Exclude the engine from `optimizeDeps` | Its CommonJS dependencies fail: "module is not defined" |
| Accept an importer under `/.vite/deps_ssr/` | `/` 200, a new route 200, `/admin` 307 to sign-in |

The fix is the third row (proven). The refusal stays for every other importer. The new `test:site-dev` installs the packed tarball, because a `file:` link hides the fault. The `design` workflow has room for it: 6 of its 20 minutes at `0e94de708`.

## 2. The list

Today `definitions/features.json` is `{ "features": [] }`, every kind's `defaultFeatures` is `[]`, and `node scripts/checks/check-definitions.mjs` prints `4 schemas match definitions/`. `scripts/build/emit-definitions.mjs` already writes the ids into `cairn-site-1` and `cairn-theme-1` and refuses a default that names no feature.

- The rows are `{ "id": "search" }`, `{ "id": "contact" }`, and `{ "id": "tags" }`. A row is an object, so events can add a key for its content type later.
- The package's `files` list ships `definitions/kinds.json` and not `features.json`. Add it.
- `scripts/catalog/kinds.test.mjs` lines 17, 18, and 36 assert empty defaults.
- `src/lib/scaffold/shell.ts` picks shells by `Pick<SiteRecord, 'theme'>`. The pick gains `features`, and a view or a route may name the feature it belongs to. A shell of a feature that is off isn't written, and `cairn pages` and `cairn take-over` don't offer its view.
- `virtual:site-config` already exports each top-level key of `cairn-site.json`, so stock code reads `features` from it.
- `layoutLoad` returns `features`, which a theme reads from `page.data`.

Searches, run with `git grep -l` or `grep -rl` over the tree:

| Search | Files | What happens to them |
| --- | --- | --- |
| `defaultFeatures\|features.json\|featureId` | 12 | `definitions/kinds.json`, the two schemas, and the tests under `scripts/build` and `scripts/catalog` change. `emit-definitions.mjs` and `scripts/catalog/index.mjs` already handle a filled list. `BACKLOG.md` and `CHANGELOG.md` are records. `theme-directory.md` gains the new views |
| `SHELL_VIEWS\|shellPaths\|shellFor(` | 10 | `shell.ts`, `site-files.ts`, `cli/site/pages.ts`, `cli/site/take-over.ts`, and the five tests change. `scripts/checks/errors.json` only quotes a message |
| `tag-filter\|TAG_FILTER\|Filter by tag` | 14 | All change or go, in `tag-filter-gone`: `ArchiveIndex.svelte`, `waymark/Home.svelte`, `cairn-public.css`, `gate-table.json`, `tag-filter.spec.ts`, three fixtures, the two lab files, two unit tests, `examples/showcase/scaffold-exceptions.json`, and the skill's `public-design-system.md` |
| `no contact form\|contact form` in `sets`, `docs`, `skills`, `src` | 2 | `sets/blog/src/content/pages/contact.md` changes. `docs/STATUS.md` changes at the closeout |
| `public tag pages` | 1 | The comment in `src/lib/scaffold/owner.ts` changes |

**Turning a feature on or off (proven by reading `cairn update`).** The owner edits `features` in `cairn-site.json`, commits, and runs `npx cairn update <the version they have>`. That command writes missing shells and deletes the shells of routes the version no longer writes. It needs a clean Git tree, and with no version it installs `latest`. It never rewrites an owner's file. So turning the contact form on also means adding lines to `cloudflare.config.ts` by hand.

The list the command prints is headed "Deleted, because the new version no longer writes them:", which is wrong for a feature turned off. Those files get a heading of their own, "Deleted, because the site no longer uses them:". The old heading stays for files a new version drops. `give-back.ts` prints a heading too.

**A copy the owner took over (read in the code).** Two things go wrong if only the shells are gated. `stock-index.ts` throws `site.index-unreadable` for a taken-over view that the theme's list doesn't hold, so every later site command would fail. `dropped-files.ts` keeps a dropped route that imports a taken-over copy, so the feature would stay reachable. The rules are:

- The index accepts any view the theme has, whichever features are on.
- `cairn pages` and `cairn take-over` offer only the views of features that are on.
- Turning a feature off deletes its route files, even one that imports the copy. The copy stays, and the command names it.
- A route file the owner edited stays, and the command names it. The contact action refuses a post with the feature off, so such a route can't send mail.

**An address the owner already uses.** `OCCUPIED` works file by file today, which could leave half a route. When any file of a feature's route is the owner's, `cairn update` writes none of that route's files and names the address. A feature that is on with no route at its address fails the build, with an error that names `cairn update`. An owner's route at the address counts as one.

**`vocabulary` as filter data.** 12 lines in four files hold it: `src/lib/stock/home.ts`, and Survey's `ArchiveIndex` and `Home`, and Waymark's `Home`. They go with the filter. No released version (`0.99.0-rc.2` to `rc.4`) has take-over, so no released site has a copy of `Home`. The word in Pennant, in Waymark's `ArticleView`, and in `stock/directives` means something else and stays.

## 3. Tags

`src/lib/delivery/content-index.ts` has `allTags()`, which counts tags on posts that aren't drafts, and `byTag()`. Both compare exact strings, so "Gear" and "gear" are two tags today. `slugify` in `src/lib/content/ids.ts` returns an empty string for Japanese.

A site with a tag vocabulary stores each tag as a lowercase hyphenated value with a label. A site without one stores what the editor typed. The rule has to serve both.

**The address (assembled, proven).** Decompose the text, drop accents that follow a Latin letter, recompose, lowercase, and turn each run of anything but letters, marks, and digits into one hyphen:

```js
t.normalize('NFKD').replace(/(\p{Script=Latin})\p{M}+/gu, '$1').normalize('NFC')
  .toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '')
```

| Tag | Address | Tag | Address |
| --- | --- | --- | --- |
| `Trip reports`, `trip-reports` | `trip-reports` | `日本語` | `日本語` |
| `Café` | `cafe` | `हिन्दी` | `हिन्दी` |
| `São Paulo` | `sao-paulo` | `йога` | `йога` |
| `C++`, `C#`, `C` | `c` | `!!!`, `🎿` | none |

Pages with Japanese and Hindi addresses were prerendered (`tags/日本語.html`, `tags/हिन्दी.html`).

- **Two tags, one address.** They are one page that lists every post of both. It takes its name from the vocabulary, or else from the spelling most posts use, with a tie going to the first in alphabetical order.
- **`C++`, `C#`, and `C`** share a page. A site that needs them apart writes "C sharp".
- **A tag with no letters or digits** shows as plain text, with no link and no page.
- **A tag only drafts use** has no page, no link, and no count.
- **A site page at `/tags`.** Entry ids are flat, so `/tags` is the one address that can clash. The page's title and text show above the tag list. The same holds for `/contact`.

Until `tag-views`, the two route files hold plain markup themselves. A view named before its files exist would break the take-over checks.

**The build (proven).** With a separate route at `/contact`, the catch-all fails the build with `prerender_entry_generator_mismatch`. `entryPageEntries` therefore leaves out `/tags` and `/contact` when those features are on. With that filter the build passed. A site with no tags builds no tag page, so `handleUnseenRoutes` in the generated `vite.config.ts` must excuse `/(site)/tags/[tag]`, as it does the archive route. `sitemap.ts` takes the tag pages through its `extra` list.

## 4. The search index

**The step (assembled, proven).** `cairnManifest`, the plugin every made site already loads, gains a Vite `buildApp` hook with `order: 'post'`. Vite documents the hook. In both `npm run build` and `cf build` it ran after the adapter had finished. `closeBundle` and `writeBundle` ran too early. The hook calls Pagefind's documented Node API:

```js
const { createIndex, close } = await import('pagefind');
const { index } = await createIndex({});
await index.addDirectory({ path: assets });          // .cloudflare/output/v1/workers/default/assets
await index.writeFiles({ outputPath: `${assets}/pagefind` });
await close();
```

The probe printed `{"html":11,"marked":10,"errors":[],…"page_count":11}` and wrote 10 fragments, 700 KB in all, in 23 ms. `cf deploy --prebuilt` uploads that folder. `vite preview` served every index file with status 200.

**The dependency.** `pagefind` goes in cairn's `dependencies`, beside `cf`. A made site owns its `package.json`, so `cairn update` can't add a package there. The platform binary is an optional dependency of about 13 MB, and it worked after `npm install --ignore-scripts`. The plugin imports it only in a build with search on.

**What is indexed (documented, proven).** Pagefind's docs say that once `data-pagefind-body` is on any page, a page without it isn't indexed. `ArticleView` puts it on the `<article>`, except in a preview and on the home page. The line of dates, the tags, and the related posts carry `data-pagefind-ignore`. Lists, the admin, and drafts have no mark or no prerendered page. In the tests, a draft's word is searched for in the unpacked fragments, because Pagefind compresses them. If no page carries the mark, as when a site took over `ArticleView` earlier, the build writes no index and warns with the name of the view.

The Contact page is served at request time, so its text isn't in the index.

## 5. The search pop-up

The ready-made modal and a dialog we wrote were both built and driven in Chromium.

| Need | Pagefind's modal | Our `<dialog>` over Pagefind's JS API |
| --- | --- | --- |
| axe | No violations | No violations |
| Theme tokens | Yes, against `:is(*, #\#)` rules of high specificity | Yes, as any theme view |
| Full screen at 320, focus returns | Yes | Yes |
| Visible Close at 1440 | No, `display: none` | Yes, 44 px |
| The mock-up's text and dates | No | Yes |
| A plain message with no index | No, its script is what is missing | Yes, at 320 and 1440 |
| Take-over | No | Yes |
| Size when opened | 184 KB script, 42 KB styles | 47 KB script, about 60 KB of WebAssembly |

The modal meets the two tests the design named. It fails the approved mock-up in three places and can't join the take-over mechanism. The pick is our dialog. The old 907.life site does the same, and its docs give the reason: "the results panel re-skins with everything else instead of carrying a second, unrelated design system".

- `src/lib/stock/search.ts` holds the logic once: load `/pagefind/pagefind.js` on first open, call `init()`, then `debouncedSearch(q, {}, 150)` and `data()` for each result shown. Each theme's `Search.svelte` holds the button and the markup.
- `Search` is a part. `Layout` and `Error` pass it to `SiteHeader`, which draws it beside the mode toggle. A site that took over `SiteHeader` has no Search button until its copy draws the part.
- Ctrl+K and Cmd+K open it, except while a dialog is already open.
- Pagefind escapes `excerpt` except for its own `<mark>`. It doesn't escape `meta.title`, so a title is drawn as text and never as HTML.
- The browser clears a filled search field on the first Escape and closes the dialog on the second.
- With no index, a dev build says the published site has search, and a live site says search isn't available right now. The browser tests run on a preview with no dev server, so the test blocks `/pagefind/`.

**Security policy.** cairn sends no Content-Security-Policy on public pages, so nothing has to change. For an owner who adds one, Pagefind documents `script-src 'wasm-unsafe-eval'`, and Cloudflare documents allowing `https://challenges.cloudflare.com`. The docs page carries both.

## 6. The contact form

Nobody who posts the form is trusted. The owner's configuration and the sign-in database are.

**The recipient.** The owner's address lives in one place that is neither public nor committed: the `editor` table in `AUTH_DB`, which setup seeds (decision 0038). The form mails the owner added first: the lowest `created_at`, then the lowest address, among the roles that `resolveOwnerLevelRoles` in `src/lib/auth/roles.ts` returns. A site may name its own owner roles, so a fixed `role = 'owner'` would miss them. The store has no such query yet. It costs no new setting. The November design's `CONTACT_TO` was a line in a committed file, so it is out. A site that signs in through Cloudflare Access alone may have no owner row, and then it has no form until one is added.

The sender is the record's `deploy.emailFrom`, as for sign-in links. The visitor's address is only ever the reply-to.

**No page of its own.** Only `blog` and `organization` have a starter `contact.md`. On another kind of site the page is titled "Contact" and shows the form alone. With no form to show either, the address answers 404, as today.

**The free plan (documented).** "On the Workers Free plan, Email Sending sends only to verified destination addresses in your account" (<https://developers.cloudflare.com/email-service/platform/limits/>). The sign-in link goes through the same binding to the same address. An owner who can sign in by email can get the form's mail. No other step is needed.

**The settings.** Six parts: `TURNSTILE_SITE_KEY` (plain), `TURNSTILE_SECRET_KEY` (secret), `EMAIL`, `CONTACT_RATE_LIMIT`, `CONTACT_FORM_RATE_LIMIT`, and an owner row. With one missing, the page shows the owner's text alone, and `contact.not_configured` names the part.

**What a post goes through, in order:**

1. The hidden field is filled: `contact.rejected` with `trap`. The visitor sees the sent message, so a bot learns nothing.
2. A field is empty, too long, or not an address: the page says which, and nothing is logged.
3. More than 3 posts from one address in 60 seconds: `rate`. A request with no `CF-Connecting-IP` skips this step, as sign-in does. Step 5 still applies.
4. Turnstile says no: `check`.
5. More than 20 checked messages for the whole form in 60 seconds: `rate`. It comes after the check so that a bot can't use up the form's allowance for real visitors.
6. The mail is sent: `contact.sent`, or `contact.send_failed` with Cloudflare's error code alone.

**How the helpers fail (read in the source).** `verifyTurnstile` returns `false` for everything from a wrong token to an outage or a 5 second timeout, and it logs `turnstile.verify_failed` with the cause. So the form fails closed: it keeps the text and says "The check didn't finish. Try again." `resolveRateLimit` answers `allowed`, `limited`, `no-binding`, or `failed`, and never throws. On `failed` the form goes on, as sign-in does (ruling `sign-in-rate-limit`), because Turnstile still guards it. `contact.rate_limit_failed` logs the gap, on the model of `auth.rate_limit_failed`.

**Turnstile (documented).** The server passes the token, the site's host, and the action `contact`. `verifyTurnstile` skips either check without a word when it isn't given the value, so the form always gives both. A token works once, so the page resets the widget after any refused post. Only the Contact page loads the script from Cloudflare. The form needs JavaScript and says so without it.

**Header injection.** A subject holding `\r\nBcc:` was accepted by the local `EMAIL` binding. cairn can't lean on the binding, so it replaces every control character in the name with a space before the name reaches the subject. The reply-to address is refused if it holds a control character, a space, a comma, or an angle bracket.

**The log.** `sendEmail()` in `src/lib/mail/send.ts` writes the recipient's address to `auth.link.sent`, so the form can't use it. It calls the binding through a small function in the form's module. `errorCode(err)` gives the code without the message, which can hold an address.

**Rate limit bindings (documented, proven).** Under `vite dev`, a binding of 3 in 60 seconds answered yes three times and then no twice. A namespace number is shared across the account's Workers, so each key carries the site's host: `contact:<host>:<address>` and `contact:<host>:all`. The two numbers can then be the same on every site. The count is kept per Cloudflare location, so the limits are approximate.

**The local dev server (documented, proven).** It shows the form with Cloudflare's test keys, `1x00000000000000000000AA` and `1x0000000000000000000000000000000AA`. The test answer always has the host `example.com` and no action, so those two checks are off with the test keys. The keys are used only when the build is a dev build and the request's host is local. `__CAIRN_DEV_BUILD__` alone isn't enough, because `VITE_CAIRN_E2E=1` sets it in a build that could be deployed.

`packages/cairn-cms-dev/src/handle.ts` returns early unless the request is for the admin, media, or a preview, so `/contact` has no owner row there and the form would never show. `contact-view` adds `/contact`, and gives the fake `editor` rows a `created_at`. A made site has that package as a dev dependency, so one change serves both `vite dev` and the browser tests. Local mail isn't delivered, and under `vite dev` it isn't printed either.

**The doctor.** `src/lib/cli/doctor/check.ts` has the states `pass`, `fail`, `skip`, `info`, and `unknown`. A `fail` makes `cairn update` fail and undo itself, so an unfinished form is `info`. The doctor reads the repo only. It can see a missing line in `cloudflare.config.ts` but not an unset secret, which the log reports.

**Copy (November design and mock-up).** "Your name". "Your email", with "Enter an email address we can reply to, like name@example.com." "Message". "Send message". "We use your name and email only to answer you." Then "Your message was sent. We answer at the address you gave.", "The check didn't finish. Try again.", "Too many messages just now. Try again in a minute.", "Your message wasn't sent. Try again later.", and "This form needs JavaScript."

Both starter sets' `contact.md` print an email address as the way to write, and the blog's says "This site has no contact form". The organization's page also holds four placeholder addresses. The text has to read true with the form on and off.

## 7. Setup

`src/lib/cli/setup/steps-accounts.ts` writes `features: []` today. `SCOPES` in `cloudflare/session.ts` has no Turnstile entry.

- **Permission.** cf 1.4.0 lists the scope `challenge-widgets.write`. Cloudflare's API page asks for "Turnstile Sites Write" to create a widget. A real sign-in grants it (section 15). A supplied token carries no list of scopes, so setup doesn't read one. It tries to create the widget, and a refusal for lack of permission turns the form off, whichever way setup signed in. The scope is asked for only when the form is chosen.
- **When.** The widget step runs before the site's files are written, because `steps-accounts.ts` refuses changed inputs after that. Its result goes in the run file and is final for the run. It is the thirteenth step, and `create-your-site.md`, `setup-recovery.md`, the plugin, and the step tests say twelve today.
- **Menu.** `siteConfigYaml` in `owner.ts` adds a Contact line when the form is on.
- **Harness.** `scripts/gate/scripted.mjs` fails on a screen it doesn't know, so the new question needs its answer there.
- **Widget.** `cf turnstile widgets create --name <name> --domains <host> --widget-mode managed`. Names aren't unique, so setup reuses one by the sitekey in its run file, or by name and host together. `cf turnstile widgets get <sitekey>` calls an endpoint whose documented reply holds `secret`. cf prints that field, on `create` too (section 15), so `rotate-secret` isn't needed.
- **Secret.** A first deploy with a declared secret unset is refused (decision 0036 and the setup-live research). The deploy already passes `--secrets-file .cairn/app-key.json`, a private file with one key. `key-file.ts` gains the second key, and the cleanup step deletes the file as today. The file is opened with `wx` and refuses an existing one, so the second key goes in by writing a new private file and renaming it over the first. The scrubber learns the secret before any later command can print it. The secret is never in the run file, an argument, or a log.
- **Not granted.** Setup goes on without the form, writes the record without `contact`, and prints where the by-hand steps are.
- **By hand.** Create the widget on Cloudflare's dashboard. Set the secret with the `cf workers secrets bulk-edit --file` steps that `tidy-and-ai-posture.md` already gives for another secret. Add the lines to `cloudflare.config.ts`, add `contact` to the record, and run `cairn update`. The secret goes first, because a deploy refuses a declared secret that isn't set.

**Overlap with the other rounds.** `setup-live` closed on 2026-12-30. `beta-fixes` changes `src/lib/vite/internal.ts` in `fix-dev-secrets`, the file `site-dev-server` fixes. `setup-agent` shares these paths with this round, so nothing here runs beside it. Only `site-dev-server` can go ahead of it, alone.

| Path | Tasks in `setup-agent` | Tasks here |
| --- | --- | --- |
| `src/lib/cli/**`, `src/lib/diagnostics/**` | the command tasks | `feature-list`, `contact-view`, `setup-features`, `setup-widget` |
| `schema/**` | `cli-dry-run`, which adds `cairn-setup-plan.schema.json` and its test | `feature-list`, `setup-features` |
| `package-lock.json`, `knip.jsonc` | `launcher` | `search-index` |
| `docs/**`, `skills/**`, `plugins/cairn/**` | the docs tasks | every task, in its docs step |
| `scripts/gate/**` | the gate tasks | `setup-features`, `features-live`, `features-fix` |
| `src/**` | `fix-1` and `fix-2` | the rest |

## 8. Minutes

`task-report` over 30 days: the planned path has a median of 75 minutes and a ninetieth percentile of 90. The actual path has a median of 60 and a ninetieth percentile of 125. Planning misses were met in 122 of 269 pull requests, and most were a file list, a stale fact, or a mechanism.

Like tasks: the `setup-live` Cloudflare tasks were 70 to 75 minutes, its step and screen tasks 80 to 85, its docs tasks 80 to 85, and its close 30. The live, fix, and close tasks here follow `setup-agent`'s `prove-1` and `fix-1`. The `setup-agent` command tasks are 80 to 90. The `survey` view pull requests, #463 to #469, took 21 to 52 minutes from open to merged.

Denials log, last 30 days: 30 entries name cairn-cms. None refused `cf`, `npx cairn`, `npm install`, or `cairn-run-gate`. One Playwright run failed because the check was down.

## 9. Backlog

| Item | Verdict |
| --- | --- |
| #388, starter posts with tags | Fold into `tag-views` |
| #826, Waymark's filter leaves out the newest post | Drop. The filter goes |
| #525, #591, Waymark's long name at 320 and its row's date | Fold into `tag-views`, which edits both files |
| #798, Pennant's header and Prettier | Fold into `search-dialog`, which edits the file |
| #589, the sitemap lists a hidden home page | Fold into `tag-pages`, which edits `sitemap.ts` |
| #573, the round `features` spec | Reword to "Write the events spec", placed after the beta and before the ecxc.ski rebuild |
| #389, the `auth-data` file map | Keep. The closeout adds `src/lib/stock/contact.ts` to its text |
| #481, #484 | Done, archived 2026-12-24 |
| #588, #740, #769, #818, #822, #745, #708, #416, #750, #752, #742, #860 | Keep. Each needs a separate design or sits in code this round doesn't change |

## 10. Decision records

Each goes to `docs/decisions/` with the next free number, status Accepted.

1. **A site's features are an on/off list in its record.** Options: always on; an add-on system with `cairn add`; a list. We pick the list, because only events needs more. Consequence: a feature's routes are shells, and `cairn update` adds and removes them.
2. **cairn builds the search index in its Vite plugin and carries `pagefind`.** Options: a line in each site's build script; a deploy hook; the plugin. We pick the plugin, because `cairn update` can't change a site's `package.json`. Consequence: each cairn install carries a 13 MB binary.
3. **The search pop-up is a dialog cairn builds over Pagefind's JS API.** Options: Pagefind's modal; our dialog. We pick ours for the visible Close, the message with no index, and take-over. Consequence: cairn owns the keyboard and focus behavior.
4. **A tag's address comes from its text, and tags that share one share a page.** Options: exact strings; the vocabulary only; the text. We pick the text. Consequence: changing the rule later breaks links.
5. **The contact form mails the first owner in the sign-in database.** Options: a committed setting; a secret; the database. We pick the database, because it is already private and already right. Consequence: a change of owner there changes who gets the mail.
6. **The contact form shows only when all its parts are set, and fails closed on Turnstile.** Options: show it and fail on send; hide it. We hide it. Consequence: an outage at Turnstile stops the form, and the text is kept.
7. **One private file holds setup's two keys until the site is live.** It replaces 0032, whose choice of place and mode stands. Options: a second file; the keychain; one file written whole again and renamed. We pick the last, because `cf deploy --secrets-file` reads one file. Consequence: the secret of the spam check is on disk for the same few minutes as the app's key.

Screened out, because each is cheap to undo: the names of the settings, the shared rate limit numbers, the order of the checks, the doctor's `info`, the test keys in development, and which spelling names a merged tag.

## 11. The common checks today

In the probe copy, `check:layers`, `check:errors`, `check:surface`, `check:docs`, and `check:consumers-must` each exited 0. `check:dead-code` stopped there because the copy has no installed showcase. `kinds.test.mjs` and `emit-definitions.test.mjs` passed, 13 tests. `test:theme-fixture` runs in the `design` workflow, whose last run on `main` succeeded.

## 12. What was not verified

- That a deployed form's mail arrives with its reply-to address. `features-live` tries it, or `features-close` when the spam check holds the test browser.
- The search pop-up with a screen reader. axe and the keyboard were checked.
- Searching text in Chinese or Japanese. No probe ran it, and no check in the spec claims it.

## 13. What a site with everything off may differ by

`features-close` compares a blog with no features, built at the round's first base and at its end. Only these differences are allowed:

- The tag filter and its data are gone from the post list and the home page (Survey and Waymark).
- Waymark's header at 320 and its row's date change (#525, #591).
- The sitemap leaves out a home page marked noindex (#589).
- The starter posts carry topics (#388), and the starter `contact.md` reads differently.
- Page data holds an empty `features` list.
- `pagefind` is in the installed packages, and nothing loads it.

A Search button, a tag link, a `/tags` or `/contact` route of cairn's, a request to Cloudflare's spam check, or a new line in `cloudflare.config.ts` is a failure.

## 14. The live test

- **The snapshot.** `cairn new` installs cairn from npm, so the code has to be published first. `publish.yml` takes a snapshot only from `main`, which holds the merged tasks by then. It goes on the `gate` tag, and an ordinary install never picks it up.
- **A person's check.** Cloudflare's live spam check may hold an automated browser. The rule in `cairn-releasing` applies: rerun once with a window, and if it still holds, ask Geoff once. No test key goes on a deployed site to get around it.
- **The sweep.** `groupReads` in `scripts/gate/sweep.mjs` has no Turnstile group, and `checkScopes` doesn't probe one. Both need it before the first site is made, or its widget would be left behind.
- **The harness run.** One `scripted` run. The naive and owner runs belong to the release round.

## 15. What `sign-in-probe` found

Run on 2027-01-02 with cf 1.4.0, in the environment that `cfEnv` in `cloudflare/run.ts` sets up. Each widget was named `cairn-probe`, for `gate.carin-test.org`.

**Granted: yes.** After `cf auth create` with setup's ten `SCOPES` and `challenge-widgets.write`, `cf auth whoami --json` gave `"tokenValid": true` and these scopes:

```text
user:read offline_access account:read zone:read account_api_tokens:create workers_scripts:write
workers_routes:write d1:write workers-r2.write dns_records:edit email_sending:write challenge-widgets.write
```

That sign-in then created, read, and deleted a widget. Whether the Turnstile permission starts on or off on Cloudflare's approval page wasn't recorded.

**The secret: returned.** The replies to `cf turnstile widgets create` and `cf turnstile widgets get <sitekey>` hold the same 14 keys, at the top level with no `result` around them:

```text
sitekey secret modified_on created_on mode domains name bot_fight_mode region offlabel ephemeral_id
clearance_level deployed_via last_modified_via
```

`secret` is a string in both, so `rotate-secret` wasn't run. The reply to `delete` holds `secret` too. Setup has to keep all three replies out of its output and its log.

**The clean-room token: works.** With `Turnstile Sites Write` added, `ws-cairn-cleanroom` made a widget and deleted it. The dashboard calls that permission Turnstile, Edit.

**A refusal: status 403, code 10000.** Before the permission was added, `create` with that token exited 1 and printed nothing to stdout. The last line on stderr was:

```text
{"error":{"kind":"api","message":"Authentication error","status":403,"errors":[{"code":10000,"message":"Authentication error"}],"messages":[],"hint":"Check your API token permissions"}}
```

`start` in `run.ts` keeps the kind and the status as the error's cause and drops the code, so `readFailure` can't return it. The kind and the status are enough to recognize this refusal. The same token could list the account's widgets while `create` was refused, so a list that works doesn't show that setup may create one.

**Cleaned up.** `cf turnstile widgets list` showed no `cairn-probe` on its one page, and `cf auth list` printed `[]`, as it did before the probe.
