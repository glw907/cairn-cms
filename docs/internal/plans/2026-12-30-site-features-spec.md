# Approve round `site-features`: search, a contact form, and tag pages before the beta

Initiative: theme-garden
Status: proposed
Merge rule: deviation

This round gives a cairn site three features that its record turns on or off: search, a contact form, and tag pages. It is done when `cairn new` makes a deployed site with all three working, in each of the three themes. It runs after `setup-agent` and before the release, so 907.life can start on the beta with what it has today.

It is 14 tasks and 1,020 planned minutes. It needs you twice: to approve one Cloudflare sign-in, and to look at the new screens, with one line in a CI workflow, at the end.

Approving this spec approves the tasks, six decision records, the backlog verdicts, the new order of the milestones, and the calls at the end. The evidence is in `docs/internal/plans/2026-12-30-site-features-research.md` ("research"), measured at `2eafb4f33`.

## Intent

"907 will be a brand new site once cairn is released. It will have the same feature as the current site." On moving search, the contact form, and tags ahead of the beta: "yes, move them ahead of the beta, events after". On search: "What is the best UI/UX for search, and since this is a theme, what will most people prefer?"

**Goals**

- A reader finds a post by a word in it, from any page, without leaving the page.
- A reader writes to the owner without seeing the owner's address.
- A reader opens a tag and sees every post that has it.
- A site carries only the features its owner turned on.

**Not in this round:** events, `cairn add`, social links, link previews, a privacy page, feeds for each tag, a page of search results, subjects or several recipients on the form, and building 907.life.

**It has failed if** the owner's address reaches a page, a committed file, or a log, if a draft can be found by search or tag, or if a site with everything off differs from today's by more than the missing tag filter.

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

An existing site turns a feature on or off by editing `features` in `cairn-site.json`, committing, and running `npx cairn update` with the version it has. That adds or deletes the feature's route files and keeps any file the owner changed. The contact form also needs a Turnstile widget, a secret, and four lines in `cloudflare.config.ts`, which a new docs page gives step by step.

## The screens

The reference is `docs/internal/plans/2026-12-30-site-features-mockup.html` for search and tags, and parts 1 to 3 of `~/Projects/initiatives/theme-garden/research/site-basics-mockups/basics-1.html` for the contact form, without its privacy link and subject menu. The colors are Survey's. Waymark and Pennant take the same layout in their own tokens.

The word "Search" stays beside its icon at every width, and the header row wraps when the menu is long. The search texts are fixed:

- Nothing typed: "Type a word or two to search every post and page."
- No match: "No results for “…”. Check the spelling or try a shorter word."
- No index: "Search isn’t available in this preview. It works on the published site."

The form's texts are in research 6. The Contact page is served on request, so search doesn't find its text.

## When it goes wrong

| What | What happens |
| --- | --- |
| Part of the form's setup is missing | The page shows the owner's text and no form. The log names the part. `cairn doctor` reports a missing line, but it can't see a missing secret |
| Turnstile is down or says no | "The check didn't finish. Try again." Nothing is sent, and the typed text stays |
| More than 3 messages from one address, or 20 in all, in 60 seconds | "Too many messages just now. Try again in a minute." |
| The rate limiter itself fails | The message goes on, still behind Turnstile, and the log says so |
| Cloudflare refuses the mail | "Your message wasn't sent. Try again later." The typed text stays |
| The sign-in doesn't grant the Turnstile permission | Setup finishes without the form and points to the steps by hand |
| No page in a build is marked for search | The build finishes, writes no index, and names the likely cause |
| Two tags have the same address, as "Gear" and "gear" do | One page lists the posts of both |
| A site already has a page at `/tags` | Its text shows above the list of tags |
| The weekly usage reaches 85 percent | The chain launches nothing |

**Spend.** About 31 percent of one week's limit, at the rate `setup-live` measured. Such figures have run high.

## What this rests on

The least proven comes first.

| Assumption | Label | Checked by |
| --- | --- | --- |
| A real sign-in grants `challenge-widgets.write`, and `cf` returns the widget's secret | Documented, not tried | `sign-in-probe`. Fallbacks: the steps by hand, and `rotate-secret` |
| A deployed form's mail arrives, with the visitor as reply-to | Documented, not tried | `features-live` |
| An owner who gets sign-in links on the free plan gets the form's mail too | Documented: "sends only to verified destination addresses" | Same address and same binding as the link |
| A build hook in cairn's Vite plugin puts the index where `cf deploy` finds it | Assembled, proven | Probe: 11 pages, 10 marked, under both builds |
| `data-pagefind-body` keeps every unmarked page out | Documented, proven | Same probe |
| A dialog we build passes axe, and focus goes back to the button | Assembled, proven | Probe at 320 and 1440 |
| The tag address rule works for text that isn't Latin | Assembled, proven | Probe: 18 tags, and pages built in Japanese and Hindi |
| Turnstile checks and the rate limits work | Documented; the limits also proven locally | Probe: three yes, two no |
| The order of the form's checks | Invented | A test for each step |

## Record

Six records, written by the first task (research 10): the on/off list; the index and `pagefind` in cairn's plugin; cairn's search dialog; a tag's address; the form's recipient; and when the form shows. Choices that are cheap to undo were screened out and are listed there too.

## Launch

The chain starts when `setup-agent` has closed. If you want it sooner, the tasks through `contact-view` could run beside `setup-agent`, one at a time, because they touch its files only in docs, the lockfile, and one doctor check. `setup-features` and `setup-widget` can't: they change `src/lib/cli/**` and the plan that `cli-dry-run`, `cli-plan`, and `cli-apply` are about to write. `site-dev-server` also follows `fix-dev-secrets` of `beta-fixes`, which changes the same file. Research 7 has the file claims.

`site-dev-server` fixes a bug on `main` that stops every new site's dev server. It would be worth landing alone, before this round.

## Every task

- `<base>` is the full SHA of `HEAD` before the first edit, and `<n>` is the pull request.
- Set the worktree up with the setup line in `cairn-build`, which also names the gate and the reviewers.
- Research is the design. Where the code and this spec differ, keep the claim, follow the code, and say so in the body. Search the file lists again on the base.
- Write each marked test first and see it fail.
- A row that names titles holds when `grep -c` of each title prints 1 in its file and `npx vitest run <file>` exits 0. None of those files exists today, unless the row says otherwise.
- A task that changes a feature turns it on in `examples/showcase` and keeps the showcase equal to what the scaffold writes.
- Each task writes the docs for its change, its entry in `CHANGELOG.md` with a `Consumers must:` line, and its entry in `MIGRATION-NOTES.md`, both under `## Unreleased`.
- No task writes `BACKLOG.md`, `docs/STATUS.md`, or `guidance-hashes.json`, or bumps a version. A gap left for later is a `File:` line in the body.
- Words a person reads go through `writing-voice`, and docs follow `cairn-writing-docs`. Never print a secret or a real `.dev.vars`.
- `standards:diff-reviewer` reads every task. A task names any others.

Rows that every table names by these words:

- **Gate**: `cairn-pass` "Gates", on the final commit, prints `gate exit: 0`.
- **Revert proof**: each title marked * fails with its subject reverted, one quoted run each.
- **Checks**: `npm run check:dead-code && npm run check:layers && npm run check:errors && npm run check:surface && npm run check:docs && npm run check:consumers-must` exits 0.
- **Widths**: the task's end-to-end titles pass at 320, 390, 768, 1440, and 2560 in Survey, Waymark, and Pennant, light and dark, with axe reporting nothing and no sideways scroll. The session looks at each full-page render beside the mock-up.
- **Credential**: the body quotes the accept of `standards:web-auth-security-reviewer` and the live admin smoke's result.
- **Close**: the body's `task-score` reads `"verdict":"accept"` with `reviewedSha` equal to `git rev-parse HEAD`, and `gh pr checks <n>` exits 0.

## Tasks

### Make a new site's dev server start

Name: site-dev-server
Files: `src/lib/vite/internal.ts`, `scripts/lab/**`, `package.json`, `docs/decisions/**`, `CHANGELOG.md`, `MIGRATION-NOTES.md`, `src/tests/**`
Exempt: `src/tests/**`
Parent: none
Launch: Opus at medium

Minutes: 60, time clause 120. Risk class `ordinary`. Research 1 and 10. This task also writes the six records.

```text
Load `cairn-pass`. Build task site-dev-server of docs/internal/plans/2026-12-30-site-features-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Import rule | in `src/tests/unit/vite-site-config-dev.test.ts`, titles 'the pre-bundled copy of stock/site may import the site config *', 'any other module is still refused *' | no file | 1 each, and the file passes |
| 2 | Installed site | a new `npm run test:site-dev`, which packs the engine, writes a site with `scripts/lab/made-site.mjs`, installs it, and asks `vite dev` for `/` and `/admin` | no script; by hand, 500 and 500 | 200 and 307 |
| 3 | Records | `grep -l 'Accepted' docs/decisions/*.md \| wc -l` | the count on the base | six more |
| 4 | Common rows | Gate, Revert proof, Checks, Close | | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 120 minutes.
```

### Try the Turnstile permission on a real sign-in

Name: sign-in-probe
Files: `docs/internal/plans/2026-12-30-site-features-research.md`
Parent: none
Wait: your approval on Cloudflare's sign-in page, which the session opens for you.
Publishes: one Turnstile widget named `cairn-probe` for `gate.carin-test.org`, deleted again.
Launch: Opus at medium

Minutes: 30, time clause 60. Risk class `ordinary`. Research 7. It uses a separate `cf` profile, so your daily sign-in doesn't change, and it removes the profile at the end. It never prints the secret.

```text
Load `cairn-pass`. Build task sign-in-probe of docs/internal/plans/2026-12-30-site-features-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Granted | `cf auth whoami --json` in the probe's profile, its scopes only, after `cf auth create` with setup's `SCOPES` and `challenge-widgets.write` | never run | the research file records granted or not |
| 2 | Secret | the key names, never the values, of `cf turnstile widgets get <sitekey>` | never run | the research file records whether `secret` is there, and what `rotate-secret` returns if not |
| 3 | Cleaned up | `cf turnstile widgets list`, names only | no `cairn-probe` | no `cairn-probe` |
| 4 | Common rows | Close | | holds |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 60 minutes.
```

### Turn the feature list on

Name: feature-list
Files: `definitions/**`, `schema/**`, `package.json`, `scripts/build/**`, `scripts/catalog/**`, `src/lib/scaffold/**`, `src/lib/site/record.ts`, `src/lib/stock/layout.ts`, `src/lib/cli/site/**`, `docs/admin/**`, `skills/**`, `CHANGELOG.md`, `MIGRATION-NOTES.md`, `scripts/checks/api-surface.md`, `src/tests/**`
Exempt: `src/tests/**`
Parent: site-dev-server
Launch: Opus at medium

Minutes: 75, time clause 150. Risk class `ordinary`. Research 2. It adds the three ids, the defaults by kind, and the rule that a shell can belong to a feature, and it starts the docs page `docs/admin/site-features.md`. It adds no route yet, so its tests use a sample row.

```text
Load `cairn-pass`. Build task feature-list of docs/internal/plans/2026-12-30-site-features-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Ids | `node -p "require('./definitions/features.json').features.map(f=>f.id).join()"`; `node scripts/checks/check-definitions.mjs` | empty; OK | `search,contact,tags`; OK |
| 2 | Shipped | `grep -c 'definitions/features.json' package.json` | 0 | 1 |
| 3 | Defaults | `node --test scripts/catalog/kinds.test.mjs scripts/build/emit-definitions.test.mjs` | passes, asserting empty lists | passes, asserting this spec's table |
| 4 | Shells | in `src/tests/unit/scaffold-features.test.ts`, titles 'a shell of a feature that is off is not written *', 'turning a feature off deletes its shells and keeps an edited one *', 'a view of a feature that is off is not offered for take-over', 'a record with an unknown feature is refused' | no file | 1 each, and the file passes |
| 5 | Update's words | `grep -c 'Deleted, because the site no longer uses them:' src/lib/cli/site/update-files.ts` | 0 | 1 |
| 6 | Common rows | Gate, Revert proof, Checks, Close | | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

### Build the tag pages' data and routes

Name: tag-pages
Files: `src/lib/content/**`, `src/lib/delivery/**`, `src/lib/stock/**`, `src/lib/scaffold/**`, `examples/showcase/**`, `docs/**`, `skills/**`, `CHANGELOG.md`, `MIGRATION-NOTES.md`, `scripts/checks/api-surface.md`, `src/tests/**`
Exempt: `src/tests/**`
Parent: feature-list
Launch: Opus at medium

Minutes: 85, time clause 170. Risk class `ordinary`. Also `standards:svelte-reviewer`. Research 3. Folds #589. The routes are `/tags` and `/tags/[tag]`, both prerendered, with one plain view each until `tag-views`.

```text
Load `cairn-pass`. Build task tag-pages of docs/internal/plans/2026-12-30-site-features-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Addresses | in `src/tests/unit/stock-tags.test.ts`, titles 'each tag in the research table gets its address *', 'two spellings with one address share a page and list every post *', 'a merged tag takes the vocabulary label, then the commonest spelling', 'a tag with no letters or digits has no address' | no file | 1 each, and the file passes |
| 2 | Drafts | same file, title 'a tag only drafts use has no page, no link, and no count *' | no file | 1, passes |
| 3 | Existing page | same file, title 'a page at /tags shows above the list and leaves the catch-all *' | no file | 1, passes |
| 4 | Build | `npm run build` in a made blog with tags, then with no tags at all | no tag files | exits 0 both times; `tags.html` and one file for each address in the first |
| 5 | Sitemap | in `src/tests/unit/stock-tags.test.ts`, titles 'the sitemap lists each tag page', 'the sitemap leaves out a home page marked noindex *' | no file | 1 each, passes |
| 6 | Common rows | Gate, Revert proof, Checks, Close | | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 170 minutes.
```

### Draw the tag pages in three themes

Name: tag-views
Files: `src/lib/themes/**`, `src/lib/stock/**`, `src/lib/scaffold/**`, `src/lib/public/**`, `sets/**`, `examples/showcase/**`, `docs/**`, `skills/**`, `CHANGELOG.md`, `MIGRATION-NOTES.md`, `scripts/theme/**`, `scripts/lab/**`, `scripts/checks/api-surface.md`, `src/tests/**`
Exempt: `src/tests/**`, `examples/showcase/e2e/fixtures/**`
Parent: tag-pages
Launch: Opus at medium

Minutes: 85, time clause 170. Risk class `ordinary`. Also `standards:svelte-reviewer` and `standards:daisyui-a11y-reviewer`. Mock-up views 1 to 4. Folds #388, #525, and #591. `Tag` and `Tags` become views a site can take over.

```text
Load `cairn-pass`. Build task tag-views of docs/internal/plans/2026-12-30-site-features-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Views | `ls src/lib/themes/{survey,waymark,pennant}/{Tag,Tags}.svelte \| wc -l` | 0 | 6 |
| 2 | Parts of the page | in `src/tests/component/theme-tags.test.ts`, titles 'the tag block follows the text and comes before related posts', 'a tag page groups its posts by year', 'browse by tag shows only when a post has a tag', 'no tag markup is drawn with the feature off *' | no file | 1 each, and the file passes |
| 3 | Take-over | in `src/tests/unit/scaffold-shell.test.ts`, title 'Tag and Tags can be taken over and given back' | 0 | 1, passes |
| 4 | Starter posts | `grep -lE '^topics:' sets/blog/src/content/posts/*.md \| wc -l` | 0 | 7 |
| 5 | In the browser | `examples/showcase/e2e/site-features.spec.ts`, title 'a reader goes from a post to a tag to all tags' | no file | passes; Widths holds |
| 6 | Common rows | Gate, Revert proof, Checks, Close | | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 170 minutes.
```

### Remove the tag filter

Name: tag-filter-gone
Files: `src/lib/themes/**`, `src/lib/stock/**`, `src/lib/public/**`, `examples/showcase/**`, `scripts/**`, `docs/**`, `skills/**`, `CHANGELOG.md`, `MIGRATION-NOTES.md`, `src/tests/**`
Exempt: `src/tests/**`, `examples/showcase/e2e/fixtures/**`
Parent: tag-views
Launch: Sonnet at medium

Minutes: 60, time clause 120. Risk class `runner`, because the gate's table names the filter's test. Also `standards:svelte-reviewer`. Research 2 lists the 12 files. The body says what a site that took over `Home` keeps.

```text
Load `cairn-pass`. Build task tag-filter-gone of docs/internal/plans/2026-12-30-site-features-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Gone | `git grep -lE 'tag-filter\|TAG_FILTER\|Filter by tag' -- src examples/showcase/src examples/showcase/e2e scripts docs/admin docs/editors skills \| wc -l` | 12 | 0 |
| 2 | Data gone | `git grep -c 'vocabulary' -- src/lib/stock/home.ts \| wc -l` | 1 | 0 |
| 3 | Theme lab | `npm run test:theme-fixture` | exits 0 on `main` CI | exits 0 |
| 4 | Common rows | Gate, Checks, Close | | hold |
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
| 1 | Dependency | `node -p "Boolean(require('./package.json').dependencies.pagefind)"` | false | true |
| 2 | Where it lands | a made blog built by `npm run build`, then by `npx cf build`; `ls .cloudflare/output/v1/workers/default/assets/pagefind/pagefind.js` | no file | the file, both times |
| 3 | Scope | in `src/tests/unit/vite-search-index.test.ts`, titles 'only pages with the mark are indexed *', 'a list, a tag page, and the home page are not indexed *', 'a build with no marked page writes no index and names the view', 'a site with search off never loads pagefind *', 'an indexing error fails the build' | no file | 1 each, and the file passes |
| 4 | Drafts and previews | same file, title 'a draft and a preview are in no fragment *' | no file | 1, passes |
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
| 1 | Parts | `ls src/lib/themes/{survey,waymark,pennant}/Search.svelte \| wc -l` | 0 | 3 |
| 2 | Texts and safety | in `src/tests/component/theme-search.test.ts`, titles 'each theme shows the three fixed texts', 'markup in a title is shown as text *', 'no search button is drawn with the feature off *' | no file | 1 each, and the file passes |
| 3 | Keyboard | `examples/showcase/e2e/site-features.spec.ts`, titles 'Ctrl+K opens search and closing returns focus and scroll', 'a word in a post finds it, and Enter opens the result' | 0 each | pass; Widths holds |
| 4 | Loaded on open | same file, title 'no pagefind request is made until search opens' | 0 | passes |
| 5 | No index | same file, title 'a dev server says search is not available' | 0 | passes |
| 6 | Common rows | Gate, Revert proof, Checks, Close | | hold |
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
| 1 | Recipient | in `src/tests/unit/stock-contact.test.ts`, titles 'the message goes to the first owner whatever the form posts *', 'the page data never holds the owner address *' | no file | 1 each, and the file passes |
| 2 | Injection | same file, titles 'a line break in the name adds no header *', 'an address with a line break, a comma, or a bracket is refused *' | no file | 1 each, passes |
| 3 | Refusals | same file, titles 'a filled trap sends nothing and shows the sent message *', 'a failed Turnstile check sends nothing and keeps the text *', 'the fourth message from one address in a minute is refused *', 'the form limit counts only checked messages *', 'a failing limiter lets the message through and is logged', 'a field over its limit is refused' | no file | 1 each, passes |
| 4 | Setup missing | same file, title 'each missing part hides the form and is named in the log *' | no file | 1, passes |
| 5 | Logs | same file, title 'no log record holds the name, an address, or the message *' | no file | 1, passes |
| 6 | Test keys | same file, title 'the Turnstile test keys are used only in the dev build *' | no file | 1, passes |
| 7 | Event table | `grep -c '`contact\.' skills/cairn-extending-a-site/references/log-events.md` | 0 | 5 |
| 8 | Common rows | Gate, Revert proof, Checks, Credential, Close | | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 170 minutes.
```

### Draw the contact form in three themes

Name: contact-view
Files: `src/lib/stock/**`, `src/lib/themes/**`, `src/lib/scaffold/**`, `src/lib/cli/doctor/**`, `sets/**`, `examples/showcase/**`, `docs/**`, `skills/**`, `CHANGELOG.md`, `MIGRATION-NOTES.md`, `scripts/theme/**`, `scripts/lab/**`, `scripts/checks/api-surface.md`, `src/tests/**`
Exempt: `src/tests/**`, `examples/showcase/e2e/fixtures/**`
Parent: contact-action
Launch: Opus at medium

Minutes: 85, time clause 170. Risk class `auth-data`, because it opens the route. The same trust rule and reviewers as `contact-action`, and `standards:daisyui-a11y-reviewer`. Mock-up `basics-1.html` parts 1 to 3. It adds the route, the doctor's report, the starter pages' text, and the steps by hand in `docs/admin/site-features.md`.

```text
Load `cairn-pass`. Build task contact-view of docs/internal/plans/2026-12-30-site-features-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Views | `ls src/lib/themes/{survey,waymark,pennant}/Contact.svelte \| wc -l` | 0 | 3 |
| 2 | Form | in `src/tests/component/theme-contact.test.ts`, titles 'an error keeps what was typed and is tied to its field', 'the sent message replaces the form and takes focus', 'a page with a missing part has no form and no address *' | no file | 1 each, and the file passes |
| 3 | In the browser | `examples/showcase/e2e/site-features.spec.ts`, titles 'a message is sent from the contact page', 'only the contact page asks Cloudflare for Turnstile', 'the owner address is in no page, data file, or script *' | 0 each | pass; Widths holds |
| 4 | Doctor | in `src/tests/unit/cli-doctor-contact.test.ts`, title 'a missing contact line is reported and does not fail the run *' | no file | 1, passes |
| 5 | Starter text | `grep -c 'has no contact form' sets/blog/src/content/pages/contact.md` | 1 | 0 |
| 6 | Common rows | Gate, Revert proof, Checks, Credential, Close | | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 170 minutes.
```

### Ask about features in `cairn new`

Name: setup-features
Files: `src/lib/cli/**`, `schema/**`, `docs/**`, `skills/**`, `CHANGELOG.md`, `MIGRATION-NOTES.md`, `scripts/checks/api-surface.md`, `src/tests/**`
Exempt: `src/tests/**`
Parent: contact-view
Launch: Opus at medium

Minutes: 75, time clause 150. Risk class `auth-data`, by the file map. Also `standards:web-auth-security-reviewer`. Research 7. The record gets the kind's defaults. A kind without the form gets one question, "Add a contact form?", and every kind takes `--contact on` or `--contact off`. The flag is optional, and the plan shows what applies.

```text
Load `cairn-pass`. Build task setup-features of docs/internal/plans/2026-12-30-site-features-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Defaults | `grep -c 'features: \[\]' src/lib/cli/setup/steps-accounts.ts` | 1 | 0 |
| 2 | Choice | in `src/tests/unit/cli-setup-features.test.ts`, titles 'each kind gets its features in the record *', 'the question is asked only where the form is off by default', '--contact overrides the kind in the screens and in a plan *', 'a plan with no --contact shows the default it used' | no file | 1 each, and the file passes |
| 3 | Schema | the plan schema `setup-agent` added, checked by its test | no such field | the plan carries `features` |
| 4 | Common rows | Gate, Revert proof, Checks, Credential, Close | | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

### Set the contact form up on Cloudflare

Name: setup-widget
Files: `src/lib/cli/**`, `src/lib/scaffold/**`, `src/lib/diagnostics/**`, `schema/**`, `docs/**`, `skills/**`, `CHANGELOG.md`, `MIGRATION-NOTES.md`, `scripts/checks/api-surface.md`, `src/tests/**`
Exempt: `src/tests/**`
Parent: setup-features
Hold: sign-in-probe
Launch: Opus at medium

Minutes: 85, time clause 170. Risk class `auth-data`: a failing test comes first. Cloudflare's replies are checked before use, and nothing they hold reaches a command as text. Also `standards:web-auth-security-reviewer` and `standards:cloudflare-workers-reviewer`. Research 7. Build on what `sign-in-probe` recorded.

```text
Load `cairn-pass`. Build task setup-widget of docs/internal/plans/2026-12-30-site-features-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Permission | `grep -c 'challenge-widgets.write' src/lib/cli/setup/cloudflare/session.ts` | 0 | 1 or more |
| 2 | Widget | in `src/tests/unit/cli-setup-widget.test.ts`, titles 'a rerun uses the widget it made and creates no second *', 'a site with the form off asks for no widget' | no file | 1 each, and the file passes |
| 3 | Secret | same file, titles 'the widget secret is only in the private key file, never in an argument, an event, the run file, or an error *', 'the cleanup deletes the file with both keys *' | no file | 1 each, passes |
| 4 | Not granted | same file, title 'without the permission setup finishes with no form and prints the steps *' | no file | 1, passes |
| 5 | Config | in `src/tests/unit/scaffold-cloudflare.test.ts`, title 'the contact lines are written only when the form is on *' | 0 | 1, passes |
| 6 | Common rows | Gate, Revert proof, Checks, Credential, Close | | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 170 minutes.
```

### Prove all three on a deployed site

Name: features-live
Files: `scripts/gate/**`, `src/**`, `docs/**`, `skills/**`, `CHANGELOG.md`, `MIGRATION-NOTES.md`
Exempt: `src/tests/**`
Parent: setup-widget
Publishes: one test site on `gate.carin-test.org`, with its repository, GitHub App, token, and Turnstile widget, all deleted again.
Launch: Opus at medium

Minutes: 75, time clause 150. Risk class `runner`. Research 6 and 7. It uses the tools and test accounts of `setup-agent`'s proving tasks, and teaches the sweep to delete widgets. A fault it finds is fixed here if small, or else filed.

```text
Load `cairn-pass`. Build task features-live of docs/internal/plans/2026-12-30-site-features-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Site | `cairn new` for a blog with `--contact on` | no such flag | the site is live with all three features |
| 2 | Search and tags | a word from a starter post in the live pop-up; a tag from its page | not built | the post is found; the tag page lists it |
| 3 | Mail | one message through the live form | not built | it arrives at the test owner's address, and reply-to is the address typed |
| 4 | Address | the live pages, data files, and scripts, searched for the owner's address | not built | 0 hits |
| 5 | Cleaned up | `bash scripts/gate/run-gate.sh sweep` | doesn't know widgets | lists nothing, widgets included |
| 6 | Harness | one gate run, by `cairn-releasing` "Gate the candidate" | | its verdict is quoted and passes |
| 7 | Common rows | Gate, Close | | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

### Close the round

Name: features-close
Files: `CHANGELOG.md`, `MIGRATION-NOTES.md`, `docs/**`, `skills/**`, `README.md`, `scripts/checks/api-surface.md`, `.github/workflows/design.yml`
Parent: features-live
Wait: one page of the new screens, in three themes at two widths, and one new line in a CI workflow.
Launch: Opus at medium

Minutes: 60, time clause 120. Risk class `runner`. It adds `test:site-dev` to CI, so the dev server can't break unseen again. It runs `cairn-build`'s close checklist and reads the round's docs as a whole. `docs/why-cairn.md` says full-text search is the developer's job, which is no longer true.

```text
Load `cairn-pass`. Build task features-close of docs/internal/plans/2026-12-30-site-features-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Changelog and migration | `CHANGELOG.md` and `MIGRATION-NOTES.md` under `## Unreleased` | none | one entry for each feature, the removed filter, and the steps for a site that took over `Home`, `SiteHeader`, or `ArticleView` |
| 2 | Docs | `docs/admin/site-features.md`; the tag page in `docs/editors/manage-your-tag-vocabulary.md`; the tag page recipe in `public-routes.md` | no page; not mentioned; build it yourself | on, off, and by-hand steps; what a tag's page is; how to turn it on |
| 3 | Evaluator page | `grep -c 'full-text search' docs/why-cairn.md` | 1 | 0, or a true sentence |
| 4 | Rulings | `grep -cE '^## .*(site-features\|contact-form\|tag-addresses)' docs/internal/engine-rulings.md` | 0 | 3 |
| 5 | Surface | `npm run check:surface` | OK | OK, with the new exports |
| 6 | CI runs the dev server test | `grep -c 'test:site-dev' .github/workflows/design.yml` | 0 | 1 |
| 7 | Smoke | the live admin smoke of `cairn-build` | | passes, quoted |
| 8 | Common rows | Gate, Checks, Close | | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 120 minutes.
```

## Backlog and the closeout

The closeout session makes these edits, because no task writes `BACKLOG.md`:

- **Milestones.** After `setup design` and `theme rounds` comes `site features`, done when `features-live` has passed. Then `release`, with 907.life on it. A new entry, `events`, goes before the `ecxc.ski rebuild`. The lines in `BACKLOG.md` and `docs/STATUS.md` that hold search and the contact form until after the beta go.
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
- The first owner added to the site gets the messages. To change who gets them, change the owners.
- A local dev server shows a working form, with Cloudflare's test keys, that delivers nothing.
- A site that already took over its header gets no Search button until it adds one. The migration notes give the line.

Method:

- Search is a dialog cairn builds, not Pagefind's. Theirs hides Close on wide screens, can't say that the index is missing, and can't be taken over.
- cairn carries the `pagefind` package, about 13 MB, because a site's `package.json` isn't ours to edit.
- The limit of 20 counts only messages that passed Turnstile, so a bot can't shut real visitors out.
- An unfinished form is a note in `cairn doctor`, not a failure, which would undo a `cairn update`.
- The log says `contact.rejected`, the name in the November design. The rest of the log says `refused`. One more event, `contact.rate_limit_failed`, records a limiter fault.
- Setup work is two tasks, because one would run past 90 minutes.
