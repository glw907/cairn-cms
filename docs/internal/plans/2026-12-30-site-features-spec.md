# Approve round `site-features`: search, a contact form, and tag pages before the beta

Initiative: theme-garden
Status: approved 2026-12-30 (Geoff: "I do.")
Merge rule: deviation
Amended: 2027-01-02, on Geoff's "go with two stages, cleanup chain beside site-features": the beta-cleanup round runs beside this one and gives way to it.

This round gives a cairn site three features that its record turns on or off: search, a contact form, and tag pages. It is done when `cairn new` makes a deployed site with all three working, and their browser tests pass in all three themes. It runs after `setup-agent` and before the release, so 907.life can start on the beta with what it has today.

It is 15 tasks and 1,135 planned minutes. It needs you twice. Early on, you approve one Cloudflare sign-in and add one permission to the clean-room token. At the end, you look at the new screens and one new line in a CI workflow. If Cloudflare's spam check turns the test browser away, you also send one message from the test site then.

Approving this spec approves the tasks, seven decision records, the backlog verdicts, the new order of the milestones, and the calls at the end. The evidence is in `docs/internal/plans/2026-12-30-site-features-research.md` ("research"), measured at `2eafb4f33`, with later checks at `0e94de708`.

## Intent

"907 will be a brand new site once cairn is released. It will have the same feature as the current site." On moving search, the contact form, and tags ahead of the beta: "yes, move them ahead of the beta, events after". On search: "What is the best UI/UX for search, and since this is a theme, what will most people prefer?"

**Goals**

- A reader finds a post by a word in it, from any page, without leaving the page.
- A reader writes to the owner without seeing the owner's address.
- A reader opens a tag and sees every post that has it.
- A site carries only the features its owner turned on.

**Not in this round:** events, `cairn add`, social links, link previews, a privacy page, feeds for each tag, a page of search results, subjects or several recipients on the form, and building 907.life.

**It has failed if** the owner's address reaches a page, a committed file, or a log, if a draft can be found by search or tag, or if a site with everything off differs from today's by anything outside the list in research 13.

## Approaches

1. **Build everything into every site.** The plainest. Every site would then carry a contact form, with its Cloudflare setup, whether or not it has a contact page.
2. **An add-on system with `cairn add`.** The November design. Only events needs it, because only events brings a new kind of content.
3. **An on/off list in the site's record.** Picked. `cairn-site.json` already has an empty `features` array. The requirement that rules out the plainest approach is that a site carries only what its owner turned on. Events can join the same list later.

## What changes for people

| Who | Today | After |
| --- | --- | --- |
| A reader | No search. The browser's find, one page at a time | "Search" in the header, or Ctrl+K or Cmd+K, opens a pop-up |
| A reader of a post | Tags don't show | A "Tags" block after the text, each tag a link |
| A reader of the post list | A row of tag buttons on long lists, in two themes | "Browse by tag", which opens the list of all tags |
| A reader of the Contact page | An email address | The owner's text, then a form |
| Someone running `cairn new` | No such choice | Features by kind of site, and a question about the contact form where it is off |
| Someone running `npm run dev` on a new site | Every page fails with a 500 | The site runs |

| Kind of site | On from the start |
| --- | --- |
| Blog | Search and tags |
| Documentation | Search |
| Organization | Search and the contact form |
| Portfolio | The contact form |
| Product or event page | Nothing |

An existing site turns a feature on or off by editing `features` in `cairn-site.json`, committing, and running `npx cairn update` with the version it has. That adds or deletes the feature's route files. It keeps any file the owner changed or took over, and says so. A feature that is on with no route at its address fails the build, and the error names `cairn update`. The contact form also needs a Turnstile widget, a secret, and four lines in `cloudflare.config.ts`, which a new docs page gives step by step.

## The screens

The reference is `docs/internal/plans/2026-12-30-site-features-mockup.html` for search and tags, and `docs/internal/plans/2026-12-30-site-features-contact-mockup.html` for the contact form. The colors are Survey's. Waymark and Pennant take the same layout in their own tokens.

The word "Search" stays beside its icon at every width, and the header row wraps when the menu is long. The search texts are fixed:

- Nothing typed: "Type a word or two to search every post and page."
- No match: "No results for “…”. Check the spelling or try a shorter word."
- No index in a dev build: "Search isn’t available in this preview. It works on the published site."
- No index on a live site: "Search isn’t available right now."

The form's texts are in research 6. The Contact page is served on request, so search doesn't find its text. A site with no `contact` page of its own gets the title "Contact" and the form alone. Setup adds a Contact line to the menu when the form is on.

## When it goes wrong

| What | What happens |
| --- | --- |
| Part of the form's setup is missing | The page shows the owner's text and no form. With no text either, the address answers 404. The log names the part. `cairn doctor` reports a missing line, but it can't see a missing secret |
| Turnstile is down or says no | "The check didn't finish. Try again." Nothing is sent, and the typed text stays |
| More than 3 messages from one address, or 20 in all, in 60 seconds | "Too many messages just now. Try again in a minute." |
| The rate limiter itself fails | The message goes on, still behind Turnstile, and the log says so |
| Cloudflare refuses the mail | "Your message wasn't sent. Try again later." The typed text stays |
| Cloudflare refuses to create the spam check | Setup finishes without the form and points to the steps by hand. That holds for the rest of the run, and a later change is by hand |
| The visitor's address is unknown | The limit for one address is skipped, as sign-in does. The limit for the form still applies |
| No page in a build is marked for search | The build finishes, writes no index, and names the likely cause |
| Two tags have the same address, as "Gear" and "gear" do | One page lists the posts of both |
| A site already has a page at `/tags` | Its text shows above the list of tags |
| The owner already has a route file at `/tags` or `/contact` | `cairn update` writes none of that feature's files there, and says so |
| The weekly usage reaches 85 percent | The chain launches nothing |

**Spend.** About 31 percent of one week's limit, at the rate `setup-live` measured. Such figures have run high.

## What this rests on

The least proven comes first.

| Assumption | Label | Checked by |
| --- | --- | --- |
| A real sign-in grants `challenge-widgets.write`, and `cf` returns the widget's secret | Documented, not tried | `sign-in-probe`. Fallbacks: the steps by hand, and `rotate-secret` |
| A deployed form's mail arrives, with the visitor as reply-to | Documented, not tried | `features-live`, or you, when the spam check holds the test browser |
| An owner who gets sign-in links on the free plan gets the form's mail too | Documented: "sends only to verified destination addresses" | Same address and same binding as the link |
| A build hook in cairn's Vite plugin puts the index where `cf deploy` finds it | Assembled, proven | Probe: 11 pages, 10 marked, under both builds |
| `data-pagefind-body` keeps every unmarked page out | Documented, proven | Same probe |
| A dialog we build passes axe, and focus goes back to the button | Assembled, proven | Probe at 320 and 1440 |
| The tag address rule works for text that isn't Latin | Assembled, proven | Probe: 18 tags, and pages built in Japanese and Hindi |
| Turnstile checks and the rate limits work | Documented; the limits also proven locally | Probe: three yes, two no |
| The order of the form's checks | Invented | A test for each step |

## Record

Seven records, written by the first task (research 10): the on/off list; the index and `pagefind` in cairn's plugin; cairn's search dialog; a tag's address; the form's recipient; when the form shows; and the private file that holds two keys, which replaces decision 0032. Choices that are cheap to undo were screened out and are listed there too.

## Launch

The chain starts when `setup-agent` has closed. Nothing here runs beside it, because it changes the same command, schema, plugin, and docs files (research 7).

The one exception is `site-dev-server`, which fixes a bug on `main` that stops every new site's dev server. It is worth landing alone, before this round, once `fix-dev-secrets` of `beta-fixes` has merged. Both change `src/lib/vite/internal.ts`.

## Every task

- `<base>` is the full SHA of `HEAD` before the first edit, and `<n>` is the pull request.
- Set the worktree up with the setup line in `cairn-build`, which also names the gate and the reviewers.
- Research is the design. Where the code and this spec differ, keep the claim, follow the code, and say so in the body. Search the file lists again on the base.
- Write each marked test first and see it fail.
- A row that names titles holds when `grep -c` of each title prints 1 in its file and `npx vitest run <file>` exits 0. None of those files exists today, unless the row says otherwise.
- In a table, `\|` stands for a plain `|`. Type the plain one.
- A test that searches for an address or a secret first plants a known one where the claim says it may be, and shows that the search finds it.
- A task that changes a feature turns it on in `examples/showcase` and keeps the showcase equal to what the scaffold writes.
- Each task writes the docs for its change, its entry in `CHANGELOG.md` with a `Consumers must:` line, and its entry in `MIGRATION-NOTES.md`, both under `## Unreleased`.
- No task writes `BACKLOG.md`, `docs/STATUS.md`, or `guidance-hashes.json`, or bumps a version. A gap left for later is a `File:` line in the body.
- Words a person reads go through `writing-voice`, and docs follow `cairn-writing-docs`. Never print a secret or a real `.dev.vars`.
- `standards:diff-reviewer` reads every task. A task names any others.

Rows that every table names by these words:

- **Gate**: `cairn-pass` "Gates", on the final commit, prints `gate exit: 0`.
- **Revert proof**: each title marked * fails with its subject reverted, one quoted run each.
- **Checks**: `npm run check:dead-code && npm run check:layers && npm run check:errors && npm run check:surface && npm run check:docs && npm run check:consumers-must` exits 0.
- **Widths**: the task's end-to-end titles pass at 320, 390, 768, 1440, and 2560 in Survey, Waymark, and Pennant, light and dark, with axe reporting nothing and no sideways scroll. The reviewer opens the full-page renders the body names, at least one for each theme and one at 320, and says so.
- **Credential**: the body quotes the accept of `standards:web-auth-security-reviewer`, and the live admin smoke's output with the path of its log.
- **Close**: the body's `task-score` reads `"verdict":"accept"` with `reviewedSha` equal to `git rev-parse HEAD`, and `gh pr checks <n>` exits 0.

## Tasks

### Make a new site's dev server start

Name: site-dev-server
Files: `src/lib/vite/internal.ts`, `scripts/lab/**`, `package.json`, `docs/decisions/**`, `CHANGELOG.md`, `MIGRATION-NOTES.md`, `src/tests/**`
Exempt: `src/tests/**`
Parent: none
Launch: Opus at medium

Minutes: 60, time clause 120. Risk class `ordinary`. Research 1 and 10. This task also writes the seven records.

```text
Load `cairn-pass`. Build task site-dev-server of docs/internal/plans/2026-12-30-site-features-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Import rule | in `src/tests/unit/vite-site-config-dev.test.ts`, titles 'the pre-bundled copy of stock/site may import the site config *', 'any other module is still refused *' | no file | 1 each, and the file passes |
| 2 | Installed site | a new `npm run test:site-dev`, which packs the engine, writes a site with `scripts/lab/made-site.mjs`, installs that tarball and not a link, and asks `vite dev` for `/` and `/admin` | no script; by hand, 500 and 500 | 200 with the home page's own heading in the body, and 307 to sign-in |
| 3 | It can fail | the same command with the fix in `internal.ts` reverted | - | exits nonzero, quoted |
| 4 | Records | the seven file names under `docs/decisions/`, each with its Status line | none | seven files, each Accepted; 0032 says which record replaces it |
| 5 | Common rows | Gate, Revert proof, Checks, Close | | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 120 minutes.
```

### Try the Turnstile permission on a real sign-in

Name: sign-in-probe
Files: `docs/internal/plans/2026-12-30-site-features-research.md`
Parent: none
Wait: your approval on Cloudflare's sign-in page, which the session opens for you, and the Turnstile edit permission added to the clean-room token, on the token page it opens.
Publishes: Turnstile widgets named `cairn-probe` for `gate.carin-test.org`, deleted again.
Launch: Opus at medium

Minutes: 30, time clause 60. Risk class `ordinary`. Research 7. It uses a separate `cf` profile, so your daily sign-in doesn't change, and it removes the profile at the end. It never prints the secret. With no answer from you in the time clause, it leaves rows 1 to 3 unmet and says so.

```text
Load `cairn-pass`. Build task sign-in-probe of docs/internal/plans/2026-12-30-site-features-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Granted | `cf auth whoami --json` in the probe's profile, its scopes only, after `cf auth create` with setup's `SCOPES` and `challenge-widgets.write` | never run | the research file lists the scopes, and says granted or not |
| 2 | Secret | the key names, never the values, of the replies to `cf turnstile widgets create` and `cf turnstile widgets get <sitekey>` | never run | the research file lists the key names, and what `rotate-secret` returns if `secret` isn't among them |
| 3 | Clean-room token | one widget made and deleted with that token | refused | both succeed |
| 4 | Refused | the reply when a token without the permission asks for a widget | never run | the research file quotes its status and code, for `setup-widget` to read |
| 5 | Cleaned up | `cf turnstile widgets list`, every page, names only; `cf auth list` | no `cairn-probe`; no probe profile | the same |
| 6 | Common rows | Close | | holds |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 60 minutes.
```

### Turn the feature list on

Name: feature-list
Files: `definitions/**`, `schema/**`, `package.json`, `scripts/build/**`, `scripts/catalog/**`, `src/lib/scaffold/**`, `src/lib/site/record.ts`, `src/lib/stock/layout.ts`, `src/lib/stock/site.ts`, `src/lib/vite/**`, `src/lib/cli/site/**`, `docs/admin/**`, `skills/**`, `CHANGELOG.md`, `MIGRATION-NOTES.md`, `scripts/checks/api-surface.md`, `src/tests/**`
Exempt: `src/tests/**`
Parent: site-dev-server
Launch: Opus at medium

Minutes: 75, time clause 150. Risk class `ordinary`. Research 2. It adds the three ids, the defaults by kind, and the rule that a shell can belong to a feature, and it starts the docs page `docs/admin/site-features.md`. It adds no route yet, so its tests use a sample row.

```text
Load `cairn-pass`. Build task feature-list of docs/internal/plans/2026-12-30-site-features-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Ids | `node -p "require('./definitions/features.json').features.map(f=>f.id).join()"`; `node scripts/checks/check-definitions.mjs` | empty; OK | `search,contact,tags`; OK |
| 2 | Shipped | `npm pack --dry-run --json`, searched for `definitions/features.json` | absent | present |
| 3 | Defaults | `node --test scripts/catalog/kinds.test.mjs scripts/build/emit-definitions.test.mjs`; the body prints each kind with its `defaultFeatures` | passes, asserting empty lists | passes, and the print equals this spec's table |
| 4 | Shells | in `src/tests/unit/scaffold-features.test.ts`, titles 'a shell of a feature that is off is not written *', 'turning a feature off deletes its shells and keeps an edited one *', 'a view of a feature that is off is not offered for take-over *', 'a record with an unknown feature is refused *' | no file | 1 each, and the file passes |
| 5 | Taken-over views | same file, title 'a taken-over view of a feature turned off stays, is reported, and the next site command still runs *' | no file | 1, passes |
| 6 | Occupied address | same file, titles 'a route file the owner already has keeps that feature from writing there, and is named *', 'a feature that is on with no route fails the build and names cairn update *' | no file | 1 each, passes |
| 7 | Update's words | in the update report's test, titles 'files a turned-off feature leaves are headed as unused by the site *', 'files a new version drops keep a true heading' | one heading for both | 1 each, passes, asserting the printed report |
| 8 | Common rows | Gate, Revert proof, Checks, Close | | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

### Build the tag pages' data and routes

Name: tag-pages
Files: `src/lib/content/**`, `src/lib/delivery/**`, `src/lib/stock/**`, `src/lib/scaffold/**`, `examples/showcase/**`, `docs/**`, `skills/**`, `CHANGELOG.md`, `MIGRATION-NOTES.md`, `scripts/checks/api-surface.md`, `src/tests/**`
Exempt: `src/tests/**`
Parent: feature-list
Launch: Opus at medium

Minutes: 85, time clause 170. Risk class `ordinary`. Also `standards:svelte-reviewer`. Research 3. Folds #589. The routes are `/tags` and `/tags/[tag]`, both prerendered. Until `tag-views`, each route file holds plain markup itself, and no theme view is named.

```text
Load `cairn-pass`. Build task tag-pages of docs/internal/plans/2026-12-30-site-features-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Addresses | in `src/tests/unit/stock-tags.test.ts`, titles 'each tag in the research table gets its address *', 'two spellings with one address share a page and list every post *', 'a merged tag takes the vocabulary label, then the commonest spelling *', 'a tag with no letters or digits has no address *' | no file | 1 each, and the file passes |
| 2 | Drafts | same file, title 'a tag only drafts use has no page, no link, and no count *' | no file | 1, passes |
| 3 | Existing page | same file, title 'a page at /tags shows above the list and leaves the catch-all *' | no file | 1, passes |
| 4 | Build | `npm run build` in a made blog whose posts hold "Gear", "gear", `日本語`, a tag only a draft has, and a page at `/tags`; then in one with no tags | no tag files | exits 0 both times. The body lists the tag files: exactly `tags.html`, `gear`, and `日本語` in the first, with the page's text in `tags.html`, and `tags.html` alone in the second |
| 5 | Sitemap | the first build's `sitemap.xml`; same test file, titles 'the sitemap lists each tag page *', 'the sitemap leaves out a home page marked noindex *' | no tag address | the same addresses as row 4; 1 each, passes |
| 6 | Common rows | Gate, Revert proof, Checks, Close | | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 170 minutes.
```

### Draw the tag pages in three themes

Name: tag-views
Files: `src/lib/themes/**`, `src/lib/stock/**`, `src/lib/scaffold/**`, `src/lib/public/**`, `sets/**`, `examples/showcase/**`, `docs/**`, `skills/**`, `CHANGELOG.md`, `MIGRATION-NOTES.md`, `scripts/theme/**`, `scripts/lab/**`, `scripts/checks/api-surface.md`, `scripts/checks/gate-table.json`, `src/tests/**`
Exempt: `src/tests/**`, `examples/showcase/e2e/fixtures/**`
Parent: tag-pages
Launch: Opus at medium

Minutes: 85, time clause 170. Risk class `runner`, because the new browser test needs its line in the gate's table, which this task adds. Also `standards:svelte-reviewer` and `standards:daisyui-a11y-reviewer`. Mock-up views 1 to 4. Folds #388, #525, and #591. `Tag` and `Tags` become views a site can take over. At least one starter tag is on two posts or more.

```text
Load `cairn-pass`. Build task tag-views of docs/internal/plans/2026-12-30-site-features-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Views | `ls src/lib/themes/{survey,waymark,pennant}/{Tag,Tags}.svelte` | none | 6 files |
| 2 | Parts of the page | in `src/tests/component/theme-tags.test.ts`, each run in all three themes, titles 'the tag block follows the text and comes before related posts *', 'a tag page groups its posts by year *', 'browse by tag shows only when a post has a tag *', 'no tag markup is drawn with the feature off *' | no file | 1 each, and the file passes |
| 3 | Take-over | in `src/tests/unit/scaffold-shell.test.ts`, title 'Tag and Tags can be taken over and given back *' | 0 | 1, passes |
| 4 | Starter posts | `grep -lE '^topics:' sets/blog/src/content/posts/*.md`; the body lists each tag with its count | none | 7 files; one count is 2 or more |
| 5 | In the browser | `examples/showcase/e2e/site-features.spec.ts`, title 'a reader goes from a post to a tag to all tags' | no file | passes, and the tag's page shows two posts; Widths holds |
| 6 | Gate table | `npx vitest run src/tests/unit/gate-tier.test.ts` | passes | passes, with `site-features.spec.ts` in the table and no other line changed |
| 7 | Common rows | Gate, Revert proof, Checks, Close | | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 170 minutes.
```

### Remove the tag filter

Name: tag-filter-gone
Files: `src/lib/themes/**`, `src/lib/stock/**`, `src/lib/public/**`, `examples/showcase/**`, `scripts/**`, `docs/**`, `skills/**`, `.claude/skills/cairn-following-public-design/**`, `CHANGELOG.md`, `MIGRATION-NOTES.md`, `scripts/checks/api-surface.md`, `src/tests/**`
Exempt: `src/tests/**`, `examples/showcase/e2e/fixtures/**`
Parent: tag-views
Launch: Sonnet at medium

Minutes: 60, time clause 120. Risk class `runner`. It deletes `tag-filter.spec.ts` and its line in `scripts/checks/gate-table.json`, because the filter it tests is gone, and removes no other test. Also `standards:svelte-reviewer`. Research 2 lists the 14 files. The migration notes keep one line for a site that copied `Home`.

```text
Load `cairn-pass`. Build task tag-filter-gone of docs/internal/plans/2026-12-30-site-features-spec.md under its "Every task" rules. Each row holds on the final commit.
Command F: git grep -lE 'tag-filter|TAG_FILTER|Filter by tag' -- . ':!docs/internal' ':!CHANGELOG.md' ':!MIGRATION-NOTES.md' ':!BACKLOG.md'
Command V: git grep -n 'vocabulary' -- src/lib/stock/home.ts src/lib/themes/survey/ArchiveIndex.svelte 'src/lib/themes/*/Home.svelte'
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Gone | F, run at `<base>` and at `HEAD` | 14 files | 14 files, then none |
| 2 | Data gone | V, run at `<base>` and at `HEAD` | 12 lines | 12 lines, then none |
| 3 | The list stays | in `src/tests/component/theme-tags.test.ts`, title 'a long post list shows every post and no filter, in each theme *' | 0 | 1, passes |
| 4 | Theme lab | `npm run test:theme-fixture` | exits 0 on `main` CI | exits 0 |
| 5 | Common rows | Gate, Revert proof, Checks, Widths, Close | | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 120 minutes.
```

### Build the search index with the site

Name: search-index
Files: `package.json`, `package-lock.json`, `knip.jsonc`, `src/lib/vite/**`, `src/lib/themes/**`, `examples/showcase/**`, `docs/**`, `skills/**`, `CHANGELOG.md`, `MIGRATION-NOTES.md`, `scripts/checks/api-surface.md`, `src/tests/**`
Exempt: `src/tests/**`
Parent: feature-list
Hold: tag-filter-gone
Launch: Opus at medium

Minutes: 75, time clause 150. Risk class `ordinary`. Also `standards:cloudflare-workers-reviewer`. Research 4.

```text
Load `cairn-pass`. Build task search-index of docs/internal/plans/2026-12-30-site-features-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Dependency | after a clean `npm ci`, a script that imports `pagefind` and indexes one page | no package | exits 0, quoted |
| 2 | Where it lands | a made blog built by `npm run build`, then by `npx cf build`; the files in `.cloudflare/output/v1/workers/default/assets/pagefind/` | no folder | `pagefind.js` both times. The body gives the count of pages indexed, equal to the count of posts and pages that carry the mark, and a known post's sentence found in a fragment |
| 3 | Scope | in `src/tests/unit/vite-search-index.test.ts`, titles 'only pages with the mark are indexed *', 'a list, a tag page, and the home page are not indexed *', 'a build with no marked page writes no index and names the view *', 'a site with search off never loads pagefind *', 'an indexing error fails the build *' | no file | 1 each, and the file passes |
| 4 | Drafts | the blog of row 2, with one word that only a draft holds; the whole output folder, fragments unpacked, searched for it | no index | 0 files, and the same search finds a published post's word |
| 5 | Common rows | Gate, Revert proof, Checks, Close | | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

### Draw the search pop-up in three themes

Name: search-dialog
Files: `src/lib/stock/**`, `src/lib/themes/**`, `src/lib/scaffold/**`, `examples/showcase/**`, `docs/**`, `skills/**`, `CHANGELOG.md`, `MIGRATION-NOTES.md`, `scripts/theme/**`, `scripts/lab/**`, `scripts/checks/api-surface.md`, `src/tests/**`
Exempt: `src/tests/**`, `examples/showcase/e2e/fixtures/**`
Parent: search-index
Launch: Opus at medium

Minutes: 85, time clause 170. Risk class `ordinary`. Also `standards:svelte-reviewer` and `standards:daisyui-a11y-reviewer`. Research 5, mock-up views 5 to 8. Folds #798. `Search` becomes a part a site can take over. A result's title is drawn as text, because Pagefind doesn't escape it.

```text
Load `cairn-pass`. Build task search-dialog of docs/internal/plans/2026-12-30-site-features-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Parts | `ls src/lib/themes/{survey,waymark,pennant}/Search.svelte` | none | 3 files |
| 2 | Texts and safety | in `src/tests/component/theme-search.test.ts`, titles 'each theme shows the four fixed texts *', 'markup in a title is shown as text *', 'no search button is drawn with the feature off *' | no file | 1 each, and the file passes |
| 3 | Keyboard | `examples/showcase/e2e/site-features.spec.ts`, titles 'Ctrl+K opens search and closing returns focus and scroll', 'a word in a post finds it, and Enter opens the result', 'a word in no post shows the no-match text' | 0 each | pass; Widths holds |
| 4 | Loaded on open | same file, title 'pagefind is asked for only after search opens, and then answers' | 0 | passes |
| 5 | No index | same file, title 'with /pagefind/ blocked on a preview, search says it is not available' | 0 | passes |
| 6 | #798 | `npx prettier --check src/lib/themes/pennant/SiteHeader.svelte` | fails | exits 0 |
| 7 | Common rows | Gate, Revert proof, Checks, Close | | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 170 minutes.
```

### Receive and send a contact message

Name: contact-action
Files: `src/lib/stock/**`, `src/lib/mail/**`, `src/lib/auth/store.ts`, `src/lib/log/**`, `src/lib/cloudflare/**`, `docs/**`, `skills/**`, `CHANGELOG.md`, `MIGRATION-NOTES.md`, `scripts/checks/api-surface.md`, `src/tests/**`
Exempt: `src/tests/**`
Parent: feature-list
Hold: search-dialog
Launch: Opus at medium

Minutes: 85, time clause 170. Risk class `auth-data`: a failing test comes first. Nobody who posts the form is trusted. The site's configuration and its sign-in database are. Also `standards:web-auth-security-reviewer`, `standards:cloudflare-workers-reviewer`, and `standards:svelte-reviewer`. Research 6 gives the order of the checks. This task builds the load and the action, with no route yet.

```text
Load `cairn-pass`. Build task contact-action of docs/internal/plans/2026-12-30-site-features-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Recipient | in `src/tests/unit/stock-contact.test.ts`, titles 'with two owners, the one added first gets the message whatever the form posts *', 'a role the site maps to owner counts as an owner *', 'the page data never holds the owner address *' | no file | 1 each, and the file passes |
| 2 | The message | same file, title 'the visitor is the reply-to and the site is the sender *' | no file | 1, passes |
| 3 | Injection | same file, titles 'a line break in the name adds no header *', 'an address with a line break, a comma, or a bracket is refused *' | no file | 1 each, passes |
| 4 | Refusals | same file, titles 'a filled trap sends nothing and shows the sent message *', 'a failed Turnstile check sends nothing and keeps the text *', 'Turnstile is asked for the site host and the contact action, and a reply without either is refused *', 'the fourth message from one address in a minute is refused *', 'the form limit counts only checked messages *', 'an unknown address skips only its own limit *', 'a failing limiter lets the message through and is logged *', 'a field over its limit is refused *', 'the checks run in the order of research 6 *' | no file | 1 each, passes |
| 5 | Off or unfinished | same file, titles 'each missing part hides the form and is named in the log *', 'a post is refused with the feature off *' | no file | 1 each, passes |
| 6 | Logs | same file, title 'no output of a sent, a refused, or a failed message holds the name, an address, or the text *' | no file | 1, passes, capturing every log call and the console |
| 7 | Test keys | same file, title 'the Turnstile test keys are used only in a dev build on a local host *' | no file | 1, passes |
| 8 | Event table | the `contact.` rows of `skills/cairn-extending-a-site/references/log-events.md` beside the `contact.` events in `src/lib/log/` | none | the same names in both, listed |
| 9 | Common rows | Gate, Revert proof, Checks, Credential, Close | | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 170 minutes.
```

### Draw the contact form in three themes

Name: contact-view
Files: `src/lib/stock/**`, `src/lib/themes/**`, `src/lib/scaffold/**`, `src/lib/cli/doctor/**`, `src/lib/diagnostics/**`, `packages/cairn-cms-dev/**`, `sets/**`, `examples/showcase/**`, `docs/**`, `skills/**`, `CHANGELOG.md`, `MIGRATION-NOTES.md`, `scripts/theme/**`, `scripts/lab/**`, `scripts/checks/api-surface.md`, `src/tests/**`
Exempt: `src/tests/**`, `examples/showcase/e2e/fixtures/**`
Parent: contact-action
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class `auth-data`, because it opens the route. The same trust rule and reviewers as `contact-action`, and `standards:daisyui-a11y-reviewer`. The reference is the contact mock-up. It adds the route, the doctor's report, the starter pages' text, and the steps by hand in `docs/admin/site-features.md`. The dev backend answers only admin, media, and preview pages today, so this task has it serve an owner on `/contact` too (research 6).

```text
Load `cairn-pass`. Build task contact-view of docs/internal/plans/2026-12-30-site-features-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Views | `ls src/lib/themes/{survey,waymark,pennant}/Contact.svelte` | none | 3 files |
| 2 | Form | in `src/tests/component/theme-contact.test.ts`, titles 'an error keeps what was typed and is tied to its field *', 'the sent message replaces the form and takes focus *', 'a page with a missing part has no form and no address *' | no file | 1 each, and the file passes |
| 3 | In the browser | `examples/showcase/e2e/site-features.spec.ts`, titles 'a message is sent from the contact page', 'only the contact page asks Cloudflare for Turnstile' | 0 each | pass; Widths holds |
| 4 | Address | same file, title 'with a known owner address and the form showing, the address is in no page, data file, or script *' | 0 | passes |
| 5 | Own page or none | `npm run build` in a made site with `contact.md`, then without it | the page alone; a 404 | exits 0 both times. The first serves the text and the form, the second the title "Contact" and the form |
| 6 | Doctor | in `src/tests/unit/cli-doctor-contact.test.ts`, title 'a missing contact line is reported and does not fail the run *' | no file | 1, passes |
| 7 | Starter text | the blog and organization `contact.md`, quoted | "no contact form"; four addresses | both read true with the form on and off, and hold no placeholder address |
| 8 | By hand | the steps in `docs/admin/site-features.md`, followed in a made site up to the deploy | no page | each step's output, quoted, and `cairn doctor` names nothing missing |
| 9 | Common rows | Gate, Revert proof, Checks, Credential, Close | | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Ask about features in `cairn new`

Name: setup-features
Files: `src/lib/cli/**`, `src/lib/scaffold/**`, `schema/**`, `scripts/gate/**`, `plugins/cairn/**`, `docs/**`, `skills/**`, `CHANGELOG.md`, `MIGRATION-NOTES.md`, `scripts/checks/api-surface.md`, `src/tests/**`
Exempt: `src/tests/**`
Parent: contact-view
Launch: Opus at medium

Minutes: 80, time clause 160. Risk classes `auth-data` and `runner`. Also `standards:web-auth-security-reviewer`. Research 7. The record gets the kind's defaults. A kind without the form gets one question, "Add a contact form?", and every kind takes `--contact on` or `--contact off`. The flag is optional, and the plan shows what applies. In `scripts/gate/scripted.mjs`, this task adds only the answer to the new question, because that run fails on a screen it doesn't know.

```text
Load `cairn-pass`. Build task setup-features of docs/internal/plans/2026-12-30-site-features-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Defaults | the `features` of the `cairn-site.json` setup writes for each of the five kinds, printed | `[]` each time | this spec's table |
| 2 | Choice | in `src/tests/unit/cli-setup-features.test.ts`, titles 'each kind gets its features in the written record *', 'the question is asked only where the form is off by default *', 'the --contact flag overrides the kind in the screens and in a plan *', 'a plan with no --contact shows the default it used *' | no file | 1 each, and the file passes |
| 3 | Menu | same file, title 'the menu has a Contact line only when the form is on *' | no file | 1, passes |
| 4 | Schema | `schema/cairn-setup-plan.schema.json` and `src/tests/unit/cli-new-dry-run.test.ts` | no such field | the plan carries `features`, and the test refuses a plan without it |
| 5 | Scripted run | the test of `scripts/gate/scripted.mjs` | unknown screen | the question is answered |
| 6 | Common rows | Gate, Revert proof, Checks, Credential, Close | | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 160 minutes.
```

### Set the contact form up on Cloudflare

Name: setup-widget
Files: `src/lib/cli/**`, `src/lib/scaffold/**`, `src/lib/diagnostics/**`, `schema/**`, `plugins/cairn/**`, `docs/**`, `skills/**`, `CHANGELOG.md`, `MIGRATION-NOTES.md`, `scripts/checks/api-surface.md`, `src/tests/**`
Exempt: `src/tests/**`
Parent: setup-features
Hold: sign-in-probe
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class `auth-data`: a failing test comes first. Cloudflare's replies are checked before use, and nothing they hold reaches a command as text. Also `standards:web-auth-security-reviewer` and `standards:cloudflare-workers-reviewer`. Research 7. Build on what `sign-in-probe` recorded. The widget is setup's thirteenth step, before the site's files are written, and the tests, docs, and plugin that say twelve change with it.

```text
Load `cairn-pass`. Build task setup-widget of docs/internal/plans/2026-12-30-site-features-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Permission | in `src/tests/unit/cli-setup-widget.test.ts`, title 'the sign-in asks for challenge-widgets.write only when the form is chosen *' | no file | 1, and the file passes, asserting the scopes passed to `cf auth create` |
| 2 | Widget | same file, titles 'a rerun uses the widget it made and creates no second *', 'a site with the form off asks for no widget *', 'the widget is for the site host alone *' | no file | 1 each, passes |
| 3 | Secret | same file, titles 'the widget secret is only in the private key file, never in an argument, an event, the run file, or an error *', 'the scrubber knows the secret before any later command runs *', 'an interrupted write leaves the first key whole *', 'a resumed run keeps both keys *', 'the cleanup deletes the file with both keys *' | no file | 1 each, passes |
| 4 | Not granted | same file, titles 'a sign-in without the permission finishes with no contact in the record and prints the steps *', 'a supplied token without the permission does the same *', 'a resumed run keeps that result *' | no file | 1 each, passes |
| 5 | Config | in `src/tests/unit/scaffold-cloudflare.test.ts`, title 'the contact lines are written when the form is on and not when it is off *' | 0 | 1, passes |
| 6 | Steps | a search of `docs/admin`, `skills`, and `plugins` for "twelve steps" | the files of `<base>`, listed | none |
| 7 | Common rows | Gate, Revert proof, Checks, Credential, Close | | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Prove all three on a deployed site

Name: features-live
Files: `scripts/gate/**`, `docs/internal/plans/2026-12-30-site-features-proof.md`, `src/tests/**`
Exempt: `src/tests/**`
Parent: setup-widget
Publishes: the next `0.99.0-dev.<n>` of all three packages on the `gate` tag, from `main`. Then test sites on `gate.carin-test.org`, each with its repository, GitHub App, token, and Turnstile widget, all deleted again.
Launch: Opus at medium

Minutes: 85, time clause 170. Risk class `runner`. Research 6, 7, and 14. It uses the tools and test accounts of `setup-agent`'s proving tasks. In `scripts/gate/**` it only teaches the sweep and `--check-scopes` about Turnstile widgets, by the names the harness already gives. It changes no product code: each fault goes in the proof file for `features-fix`.

The browser runs headless, then once with a window. It never clicks through or solves a spam check. If the check holds both times, the site stays up, row 4 is marked "for `features-close`", and that is no unmet item.

```text
Load `cairn-pass`. Build task features-live of docs/internal/plans/2026-12-30-site-features-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Snapshot | `npm view <package>@<version> version` for the three packages; `npm view @glw907/cairn-cms dist-tags` | not published | the version, three times; `latest` and `next` as at `<base>` |
| 2 | Site | `cairn new` from the snapshot, for a blog in Survey with `--contact on` | no such flag | live, with all three features in its record |
| 3 | Search and tags | a word from a starter post in the live pop-up; a tag from its page | not built | the post is found; the tag page lists it |
| 4 | Mail | one message through the live form | not built | it arrives at the test owner's address, and reply-to is the address typed; or held by the check, both tries quoted |
| 5 | Refusals | a post to the live form with a made-up token; then posts past the limit for one address | not built | the check's text, then the limit's text, and no mail |
| 6 | Address | the live pages, data files, scripts, committed files, and Worker logs, searched for the owner's address, with the count of files in each | not built | 0 hits, and the same search finds a planted address |
| 7 | Harness | one `scripted` run, by `cairn-releasing` "Gate the candidate" | - | its grade is quoted |
| 8 | Cleaned up | `bash scripts/gate/run-gate.sh sweep`, then `sweep --apply`, then `sweep` | doesn't know widgets | the first lists the widgets, the last lists nothing; or only the site row 4 left up |
| 9 | Faults | the proof file | no file | each fault with its evidence, or "no fault" |
| 10 | Common rows | Gate, Close | | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 170 minutes.
```

### Fix what the live site showed

Name: features-fix
Files: `src/**`, `schema/**`, `scripts/gate/**`, `plugins/cairn/**`, `packages/**`, `sets/**`, `examples/showcase/**`, `docs/**`, `skills/**`, `CHANGELOG.md`, `MIGRATION-NOTES.md`, `scripts/checks/api-surface.md`
Exempt: `src/tests/**`
Parent: features-live
Launch: Opus at medium

Minutes: 75, time clause 150. Risk class `auth-data`. Also the reviewers of each path it changes. It takes each fault in the proof file and fixes it with a test, or files it with the reason it can wait. A fault in a goal of this round never waits. It changes `scripts/gate/**` only for a fault the proof file blames on the harness, and never to make a failed run pass. With no fault, it adds one line to the proof file and ends.

```text
Load `cairn-pass`. Build task features-fix of docs/internal/plans/2026-12-30-site-features-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Faults | each fault in the proof file | open | fixed with its commit, or a `File:` line and its reason |
| 2 | Tests | a title for each code fix | - | listed, each quoted failing without the fix |
| 3 | Or nothing to fix | the proof file | - | "No fault to fix", and no other change |
| 4 | Common rows | Gate, Checks, Credential, Close | | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

### Close the round

Name: features-close
Files: `CHANGELOG.md`, `MIGRATION-NOTES.md`, `docs/**`, `skills/**`, `README.md`, `scripts/checks/api-surface.md`, `scripts/lab/**`, `.github/workflows/design.yml`
Parent: features-fix
Wait: one page of the new screens, in three themes at two widths, and one new line in a CI workflow. Only if the spam check held the test browser, also one message you send from the live test site.
Publishes: only if `features-fix` changed product code, the next snapshot on the `gate` tag and one more test site, deleted again.
Launch: Opus at medium

Minutes: 75, time clause 150. Risk class `runner`. It adds `test:site-dev` to CI, so the dev server can't break unseen again. It runs `cairn-build`'s close checklist and reads the round's docs as a whole. `docs/why-cairn.md` says full-text search is the developer's job, which is no longer true. If a message waits for you, the body's `## Before merge` gives the site's address, the check that the mail arrived, and the sweep.

```text
Load `cairn-pass`. Build task features-close of docs/internal/plans/2026-12-30-site-features-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Changelog and migration | the entries of `CHANGELOG.md` and `MIGRATION-NOTES.md` under `## Unreleased`, listed | none | one for each feature, one for the removed filter, and the steps for a site that copied `Home`, `SiteHeader`, or `ArticleView` |
| 2 | Docs | `docs/admin/site-features.md`; the tag page in `docs/editors/manage-your-tag-vocabulary.md`; the tag page recipe in `public-routes.md` | no page; not mentioned; build it yourself | on, off, and by-hand steps; what a tag's page is; how to turn it on; each quoted by its heading |
| 3 | Evaluator page | the sentence about search in `docs/why-cairn.md`, quoted | the developer's job | says search is built in |
| 4 | Rulings | `grep -cE -e '^## .*site-features' -e '^## .*contact-form' -e '^## .*tag-addresses' docs/internal/engine-rulings.md` | 0 | 3 |
| 5 | Surface | `npm run check:surface`; the exports this round added, listed | OK | OK, and each is in `api-surface.md` |
| 6 | Everything off | a blog with no features, made and built from the engine at the round's first `<base>` and again at `HEAD`; its pages and files compared | - | each difference is in research 13's list |
| 7 | Live again | if `features-fix` changed product code, the failed rows of `features-live` on a new site, then the sweep | - | each holds, or "no product change" |
| 8 | CI runs the dev server test | the `design` run on `HEAD`, linked, with the step's output and the job's minutes | no step | the step passed, and the job is under 15 of its 20 minutes |
| 9 | Common rows | Gate, Checks, Credential, Close | | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

## Backlog and the closeout

The closeout session makes these edits, because no task writes `BACKLOG.md`:

- **Milestones.** After `setup design` and `theme rounds` comes `site features`, done when `features-close` has merged. Then `release`, with 907.life on it. A new entry, `events`, goes before the `ecxc.ski rebuild`. The lines in `BACKLOG.md` and `docs/STATUS.md` that hold search and the contact form until after the beta go.
- **Folded in:** #388, #525, #589, #591, and #798.
- **Dropped:** #826, whose filter is gone.
- **Reworded:** #573 becomes "Write the events spec", placed under `events`.
- **Already done:** #481 and #484, both archived on 2026-12-24.

The items that stay open are in research 9. A full backlog sweep is due (`check-backlog --due` lists 13 items), in a separate session.

## Calls Claude made

Product and taste:

- Tag links sit after the text, not under the title.
- "Browse by tag" on the post list is how a reader finds the tag list. The old filter goes, in Survey and Waymark. A site with tags off then has no way to narrow its list.
- "Gear" and "gear" are one page. So are "C", "C++", and "C#".
- A product or event page starts with no features. Setup offers it the contact form.
- A page the owner already has at `/tags` keeps its text, above the list.
- With any part of its setup missing, the form doesn't show at all, even when only a rate limit is missing. The November design still sent mail then.
- The first owner added to the site gets the messages. Two added at the same moment are told apart by address, in alphabetical order. To change who gets them, change the owners.
- A local dev server shows a working form, with Cloudflare's test keys, that delivers nothing.
- A site that already took over its header gets no Search button until it adds one. The migration notes give the line.
- Turning a feature off keeps a copy the owner took over. The copy isn't used until the feature is on again.
- Setup asks Cloudflare for the spam check permission only when the form is chosen.

Method:

- Search is a dialog cairn builds, not Pagefind's. Theirs hides Close on wide screens, can't say that the index is missing, and can't be taken over.
- cairn carries the `pagefind` package, about 13 MB, because a site's `package.json` isn't ours to edit.
- The limit of 20 counts only messages that passed Turnstile, so a bot can't shut real visitors out.
- An unfinished form is a note in `cairn doctor`, not a failure, which would undo a `cairn update`.
- The log says `contact.rejected`, the name in the November design. The rest of the log says `refused`. One more event, `contact.rate_limit_failed`, records a limiter fault.
- Setup work is two tasks, because one would run past 90 minutes.
- Setup finds out whether it may create the spam check by trying. A sign-in and a supplied token then behave the same.
- The spam check is made before the site's files are written, because setup doesn't change those files afterwards.
- `Home` loses its `vocabulary` data. No released cairn lets a site take over `Home`, so no one depends on it.
- A test browser never answers a spam check it is held by.
