# Research for the round that lets an agent set up a site

This file holds the evidence and the long design for `2026-12-28-setup-agent-spec.md`. The brief is
`2026-12-28-setup-agent-spec-brief.md`. Everything was measured on 2026-12-28 at
`4343a3a3a` in this worktree unless a line says otherwise. "Merged" means read in code on `origin/main`. "Spec only"
means read in `2026-12-25-setup-live-spec.md` or its research and in no code.

## 1. What Geoff decided

| Decision | His words | What it settles |
| --- | --- | --- |
| The next round | "I'd like to organize the next round of cairn work, progressing towards the beta release." | This round, then a release round |
| Health and logs | "Should we ever build them?", then "Yes." to dropping both | Neither command is built |
| Order | "1", rounds in which agents prove setup before he runs it | Proof by agents comes first |
| Package name | "1", keep `@glw907/cairn-cms` | No rename, no placeholder package |
| npm's `latest` | "That looks good." | `latest` moves with `next` when a beta passes its gate; the release round builds it |
| Spending stop | "What is the $100 about? We're using tokens, not API credit?" | The $100 stop goes; fifteen agent runs and the cutoff on one run stay |
| Agents first | "you should test and polish the agent-driven mode first, and I'll follow with the human testing" (2026-11) | This round tests no screens with a person |
| This document | "No, go ahead and write the spec." | The design; neither the spec nor a merge |

## 2. Where the brief was wrong or short

| Brief | Found |
| --- | --- |
| 12 of 29 `setup-live` pull requests merged | 16 of 29 at `df8ffd7ac` (#514 to #529) |
| The $100 stop is in `run-gate.sh` and the proving skill | Four files: `scripts/gate/run-gate.sh:185`, `scripts/gate/README.md:76`, `.claude/skills/cairn-proving-setup/SKILL.md:95`, `.claude/skills/cairn-releasing/SKILL.md:270` |
| Three schemas go with the health and logs commands | A fourth is orphaned: `schema/cairn-auth-check.schema.json`, for the deleted `cairn auth`. `credentials.md` also teaches two read tokens and an account value only those commands read, and `check-symbols-allowlist.mjs:11` allows their names |
| The file list for health and logs | Also `.claude/skills/cairn-writing-docs/references/docs-register.md:264`. The "README" is `docs/admin/README.md`, not the root one |
| Banners in the docs | 46 files hold "being rebuilt", 34 of them real. Many sit outside `README.md`, `docs/admin/**`, and `plugins/cairn/**` (section 11) |
| Setup prints four links that don't resolve | Two are in today's code, `/themes` and `/docs/admin/`. `/start` and `/deploys` aren't in `src/lib` at either commit |
| Geoff's one npm sitting | Two more steps are certain. The clean room's Cloudflare token ended on 2026-12-09, and the clean room's Unix user isn't on `pavilion` (section 15) |
| Whether `npx cairn new` works in an empty folder | It doesn't. npm's `cairn` (0.8.0) belongs to someone else, and so does `create-cairn` (0.2.1) |
| The harness needs the deleted launcher removed | The stand-in, the scripted leg, the grader, and the sweep all follow the deleted tool's screens, records, and names, so this is four tasks |
| The sweep covers what a run makes | It misses the deploy token, the mail subdomain, and the mail records |

## 3. The command's flags

`cairn new` in a terminal is the person's command and stays as `setup-live` leaves it. Three modes are for agents, and
they never prompt.

| Form | What it does | Reaches a provider |
| --- | --- | --- |
| `cairn new --dry-run <answers>` | Prints the plan as one JSON document, `checked: false` | No |
| `cairn new --plan <answers>` | Signs in, checks the answers and names, writes `.cairn/plan.json`, prints events | Reads only |
| `cairn new --apply <file>` | Runs the plan, or continues it, and prints events | Yes |

| Answer flag | Value | When it's missing |
| --- | --- | --- |
| `--name` | The site's name | Usage error |
| `--kind` | A kind's id from `readKindChoices` | Usage error listing each id and description |
| `--theme` | A theme's id, one the kind offers | Usage error listing the kind's themes |
| `--theme-option <key>=<value>` | Repeatable | The theme's first value, shown in the plan |
| `--address` | The host name the site gets | Usage error |
| `--email` | The owner's sign-in email | Usage error |
| `--ai` | `invite` or `decline`, the `AiPosture` values | Usage error with a sentence on each |
| `--account` | A Cloudflare account id | Used when the sign-in sees one account; else a usage error naming the accounts |

- One usage error names every missing or wrong flag at once, so an agent asks the owner once. It exits 2, by record
  0013, and prints to stderr with the command's help.
- The three modes exclude each other. `--apply` takes no answer flag. An answer flag without `--dry-run` or `--plan`
  is a usage error that names both.
- `--json` is accepted with each mode and changes nothing, since their output is always JSON. The brief and the older
  designs write `--dry-run --json`, and an agent that has read either gets what it expects.
- `--name` repeated, a control character in a value, or a value over the run file's limits is refused by the same
  validators the screens use. No second rule is written.
- Gone with the old tool: `--posture`, `--host`, `--zone`, `--site-theme`, `--resume`, `--new`, `status`, `--color`.
  Each is an unknown option now.
- Only plain `cairn new` needs a terminal. All three modes run without one. Over SSH, `--dry-run` runs, and `--plan`
  and `--apply` refuse with `setup.over-ssh`, since GitHub returns to the browser on the same computer. `--plan` with
  a supplied token runs over SSH too, because it opens no page.
- Exit codes: 0 done, 1 failed or timed out, 2 usage, 130 stopped by a signal.

## 4. The plan file

`.cairn/plan.json`, validated by the new `schema/cairn-setup-plan.schema.json`. The `.cairn` folder is ignored by git
and by the empty-folder check (merged, `write-files.ts:106`). The schema is closed at every level and is written with
`closed`, `describeProblem`, and `readStateFile` from `state.ts` (merged).

```json
{
  "schemaVersion": 1,
  "engine": "0.99.0-dev.3",
  "madeAt": "2026-12-28T18:00:00Z",
  "folder": "/home/sam/tern-notes",
  "checked": true,
  "cloudflare": { "accountId": "…", "accountName": "Sam", "zoneId": "…", "zoneName": "example.org" },
  "answers": { "siteName": "Tern notes", "kind": "blog", "theme": "…", "themeOptions": {}, "aiPosture": "decline", "address": "notes.example.org", "email": "sam@example.org" },
  "creates": { "repository": "tern-notes", "worker": "tern-notes", "database": "tern-notes-auth", "bucket": "tern-notes-media", "app": "cairn-tern-notes", "deployToken": "cairn-deploy-tern-notes" },
  "steps": [{ "id": "database", "label": "…" }],
  "approvals": [{ "waiting": "approve-create-repository", "sentence": "…" }],
  "review": [{ "label": "Address", "value": "notes.example.org" }]
}
```

- `answers` has the shape of the run file's `answers` (merged, `run-file.ts`). `steps` lists the step table's rows in
  order. `review` holds the Review screen's rows, so the owner of an agent's run approves the same words.
- `cloudflare` is required when `checked` is true and refused when it's false.
- `--plan` replaces an older plan file by a new file and a rename. It refuses when a run file already holds answers,
  and says to continue that run instead.
- `--apply` refuses, before it reaches a provider, a plan that is unchecked, was made in another folder, was made by
  another engine version, fails the schema, or names something `deriveNames` wouldn't. Each refusal exits 2 and says
  to make the plan again. So an edited plan can change an answer only through `--plan`.
- The file holds no secret. It holds the owner's email and account name, as the run file does.
- After `--plan`, the Cloudflare sign-in stays in the computer's keychain for `--apply`, and it ends by itself. A plan
  nobody applies leaves that sign-in and the file, and no resource.

## 5. The events

One JSON object on each line of stdout, matching `schema/cairn-setup-event.schema.json`. stderr holds sentences for a
person. The screen's own report type (merged, `progress-state.ts`) is the source: "one report serves this screen and
the JSON stream an agent reads". Changes to the schema:

| Change | Why |
| --- | --- |
| Add kind `planned`, with `path` and `review` | #469: a plan's stream ended like a finished run |
| `summary` stays the only end of a finished `--apply` | The same |
| Remove `approve-install-all` and `reconsent-cloudflare` | `setup-live` has neither |
| Add `approve-create-repository` | Its first GitHub page |
| `waiting` gains optional `link`, `until`, and `code` | `setup-live`'s `waiting` has `link` and `until`; the code is below |
| `summary` loses `suffixReason` and `zoneChosen`, gains `admin` and `opened` | No suffixes now; the owner's first sign-in is below |
| The description drops `--resume` | The flag is gone |

- `code` is the short code Cloudflare's sign-in page asks for. The schema's description forbids a "code" today, and it
  meant GitHub's exchange code. RFC 8628 3.3 says the client "displays or otherwise communicates the "user_code" and
  the "verification_uri" to the end user", so this one is meant to be shown. The device code, which is the secret, stays
  inside `cf`. The new description names both.
- `--plan` uses two step ids of its own, `sign-in` and `check`, and `--apply` uses the step table's.
- A failure is one `step_failed` event with the same five parts the screen shows, then exit 1. A stop by signal prints
  no event. An event line passes through the scrubber (merged, `scrub.ts`; record 0039).
- The stream is finished only when its last line is `summary`. A `planned` line says "The plan is ready. Setup has
  created nothing."

## 6. How a stopped run continues

- The same command in the same folder continues: `--apply .cairn/plan.json`. The run file holds what was made, and
  each step looks before it acts (record 0022). The first event is then `resumed` with the step it starts at.
- `--apply` compares the plan's answers and account with the run file's. Equal continues. Different refuses, exits 2,
  and says which answer differs.
- A person can take over with `npm create cairn-site` in the folder, since both use one run file.
- `cf`'s sign-in may have ended. Then the step waits again with `approve-cloudflare`.
- There is no list of runs outside the folder. The deleted tool had one, and the grader read it.
- Claude Code stops a foreground command at 10 minutes at most, and in an unattended `-p` run a background one after 10
  or 30 (code.claude.com, "Time limit for background commands", read today; installed version 2.1.358). One proving run waited 11.4 minutes
  for HTTPS alone. So the docs tell an agent to run `--apply` in the background with the longest limit it can ask
  for, and to run the same command again if it's cut off.

## 7. The owner's approvals

Setup opens each page in the owner's browser itself. The agent never opens, reads, or fills one. The event repeats the
link in case no page opened.

| `waiting` | Sentence the agent shows | Ends |
| --- | --- | --- |
| `approve-cloudflare` | "Sign in to Cloudflare in the page that opened, check that the code is {code}, turn on the API tokens switch, and approve. If no page opened, go to {link}." | At the code's own limit, about 5 minutes; setup asks for a new code twice, each a new event |
| `approve-create-repository` | "On the page that opened, make the empty repository {repository}. If no page opened, go to {link}." | 15 minutes |
| `approve-create-app` | "On the same page, create the GitHub app {app}." | 15 minutes |
| `approve-install-repo` | "Install the app on {repository} only." | 15 minutes |

- `{link}` for GitHub is the local page, `http://127.0.0.1:<port>`, which works only on the owner's computer.
- When a wait ends, the event is `step_failed` with `setup.approval-timed-out`, exit 1, and the same command
  continues. An agent tells the owner before it starts that about ten minutes of their attention is needed.
- With `CAIRN_CF_SETUP_TOKEN` set, the first row doesn't happen. `setup-live` checks that the token can create tokens
  (merged, `cloudflare/session.ts`), stores it nowhere, and prints none of it.
- The owner's first sign-in link is a secret for ten minutes (record 0038), so it's never in an event, on stdout, or in
  the agent's hands. Setup opens it in the owner's browser. `summary` carries `admin`, the plain admin address, and
  `opened`, true or false. The sentence: "Setup opened your site's admin in your browser, signed in. If it didn't open,
  go to {admin} and ask for a sign-in link with {email}." The table for a person at a terminal doesn't change.

## 8. The launcher

`packages/create-cairn-site/`, an npm workspace by the existing `packages/*` line. Files: `package.json` (`bin`
`create-cairn-site`, no dependencies, `files` of one script), `index.js` under 60 lines, `README.md`, `LICENSE`.

1. It reads its own version from its own `package.json`, and never names `latest`, `next`, or `gate`.
2. If the current folder has `node_modules/@glw907/cairn-cms/package.json`, it uses that one, whatever its version. A
   folder that is partway through setup keeps its engine.
3. Otherwise it writes a private `package.json` when there is none, and runs
   `npm install --save-exact @glw907/cairn-cms@<own version>` with an argument list, never a shell string. It sends
   npm's output to stderr, so stdout stays the engine's.
4. It runs `process.execPath` on the engine's `dist/cli/bin.js` with `new` and its own arguments, inherits the
   terminal, passes signals on, and exits with the child's code, or 130 when a signal ended it.

- Every command in the docs is `npm create cairn-site`, with flags after `--`. So the owner's agent needs one command
  for each mode, and the clean room's sandbox already allows both spellings.
- `isLauncherPackage` (merged, `write-files.ts:69`) accepts the `package.json` it writes.
- `--dry-run` through the launcher still asks npm for the engine when the folder has none. The engine itself contacts
  nothing, and the docs say that.
- `npm create <name>` is `npm exec create-<name>` (docs.npmjs.com, `npm init`).
- Until the release round moves npm's `latest`, a person's `npm create cairn-site` gets 0.99.0-rc.4, the old launcher.
  The proving runs set `npm_config_tag=gate`, as the harness does today.

### Publishing it

`publish.yml` has no line for it today (`grep -c create-cairn-site` prints 0). It needs the manifest in both loops
(:141, :151), the snapshot stamp (:178), the pack (:183), a `publish-create` job shaped like `publish-dev`
(environment `npm-publish`, `id-token: write`, `--tag gate --provenance`), and its name in `promote`'s list (:351,
:367). `gate` is 2.0.0-dev.9 on that package and moves down to 0.99.0-dev.<n>. npm refuses a lower version only for an
implicit `latest`, so an explicit tag should move. No command tested that, so `snapshot` checks it at once.

The next snapshot number is one more than the highest `0.99.0-dev.<n>` across the three packages. Today that is 3,
and `setup-live`'s live run will probably take it.

## 9. Deletes and renames when `main` moves (#854)

Merged code. `content-routes-entry-destructive.ts:252` and `:509` call `backend.commit(backend.defaultBranch, …)` with
no `expectedHead`. The other writes to `main` read `branchHead` first, for example dictionary `:55` and settings
`:411`. `commitFiles` (`src/lib/github/repo.ts:273`) throws `CommitConflictError` when the head differs, and both
actions already turn that into "This entry changed since you opened it. Reload and try again."

1. Read `branchHead(defaultBranch)` before the first content read. Refuse with the same message when it's null.
2. Pass that commit id as the ref of every read of `main` in the action (`Backend.readFile(path, ref)`).
3. Pass it to `commit` as `expectedHead`.

`repo.ts:62` reads by `?ref=<branch>`. GitHub can answer a branch read from a copy that lags. A read by commit id can't
lag, so step 2 settles that question for these two actions. The task checks the other writes for the same gap and files
what it finds. This catches a change made during one request, never one made since the page loaded.

#896 is in the same file and is folded: both refusals name an unpublished entry only when `canReach` allows it, and
otherwise give a count: "Another editor has unpublished edits in {n} entries you can't open."

## 10. The health, logs, and auth leftovers

`git grep -lE 'cairn (health|logs)\b|cairn-health|cairn-logs'` finds 25 files, 14 outside the plan files and archives.

| Hit | Verdict |
| --- | --- |
| `schema/cairn-health.schema.json`, `cairn-health-summary.schema.json`, `cairn-logs.schema.json`, and `cairn-auth-check.schema.json` | Delete |
| `docs/admin/tripwire.md`, 3,111 words | Delete, with its row in `docs/admin/README.md:39` |
| `docs/admin/credentials.md:75-144`, `:182-184` | Remove `CAIRN_CF_ACCOUNT_ID`, `CAIRN_CF_READ_TOKEN`, `CAIRN_GH_READ_TOKEN`, and `cairn auth set` |
| `docs/admin/is-it-working.md:67`, `:69`, `:77`, `:78`, `:101`, `:113`, `:129` | Point to `npx cf observability tail --worker <worker>`, `npx cairn doctor`, and `/healthz` |
| `docs/admin/troubleshooting.md:90` | The same |
| `skills/cairn-extending-a-site/references/debug.md:28`, `:30` | The same |
| `.claude/skills/cairn-writing-docs/references/docs-register.md:264` | Use another example |
| `docs/internal/engine-rulings.md:448` | Drop "or a later `cairn health`" |
| `src/tests/unit/gate-tier.test.ts:81` | Name `schema/cairn-setup-event.schema.json` |
| `scripts/checks/check-symbols-allowlist.mjs:11-18` | Drop each name no code reads |
| `src/lib/diagnostics/conditions.ts:332`, `docs/admin/is-it-working.md:297` | Dismissed: "cairn logs" is a verb there |
| `src/tests/unit/check-leaks.test.ts:125` | Dismissed: sample text |
| BACKLOG, ARCHIVE, MIGRATION-NOTES, 11 plan files | Dismissed: history |
| `src/lib/cli/setup/old-records.ts` | Stays: it deletes the old tool's `tripwire.env` |
| `src/lib/cli/site/child.ts:24`, `cli-child.test.ts:21` | Stay: the list hides those values from the programs the command starts |
| `handle.ts`, `guard-tripwire-worker-env.test.ts` | Stay: another tripwire |

## 11. The banners

`git grep -l 'being rebuilt'` finds 46 files. The task's own search on its base replaces this list.

- Real, 34: `CLAUDE.md`, `README.md`, `docs/why-cairn.md`, `docs/internal/engine-rulings.md`,
  `examples/showcase/README.md`, `.claude-plugin/marketplace.json`, `scripts/gate/README.md`,
  `scripts/checks/check-symbols-allowlist.mjs`; 14 pages of `docs/admin/` (README, create-your-site, credentials, deploys,
  invite-editors, is-it-working, own-your-domain, set-up-with-an-agent, setup-recovery, setup-reference, site-record,
  suggested-plugins, tripwire, troubleshooting); two of `plugins/cairn/` (`plugin.json`, the skill); five of `.claude/skills/` (cairn-proving-setup,
  cairn-releasing, docs-register, what-cairn-is-and-is-not, durable-gotchas); and five of `skills/`
  (cairn-building-admin-screens, and adopt-cairn, debug, preflight, and second-sign-in-group). `tripwire.md` goes with
  the health page.
- Dismissed, another meaning, 4: `check-snippets.mjs:67`, `check-symbols.mjs:54`, `check-visuals.mjs:30`, and
  `check-visuals.test.ts:262`, where a docs track "being rebuilt" may hold no page.
- Dismissed, history, 8: `CHANGELOG.md`, `MIGRATION-NOTES.md`, and the plan files.

## 12. Links setup prints

Read with one request each today:

| Link | Status | Printed by |
| --- | --- | --- |
| `https://cairn.pub/themes` | 404 | `src/lib/cli/term/questions.ts:163` |
| `https://cairn.pub/docs/admin/…` | 404 | `src/lib/diagnostics/conditions.ts:615`, on every doctor failure |
| `https://cairn.pub/start`, `/deploys` | 404 | Nothing in `src/lib` today |
| `https://cairn.pub/help` | 200 | - |
| `https://github.com/glw907/cairn-cms/blob/main/docs/admin/is-it-working.md` | 200 | The replacement |

`conditionDocsUrl` (`:618`) strips `.md`. The base becomes `https://github.com/glw907/cairn-cms/blob/main/docs/admin/`
and `.md` stays. The themes line goes, since no page shows the themes and the screen already describes each. A new
unit test collects every `https://` literal under `src/lib/cli`, `src/lib/diagnostics`, and `src/lib/scaffold`, and
fails for a cairn.pub path outside a list of those that answer, which holds `/help` alone. The gate has no network, so the
task also requests each link once and puts the statuses in its body. Building cairn.pub pages is out of scope.

## 13. The docs

Each page names one command form, `npm create cairn-site`. Each setup page says that setup has been tested on Linux
only. No page promises a cost it can't source. `cairn-writing-docs` governs, and each edited page passes its checks.

| Page | What changes |
| --- | --- |
| `docs/admin/set-up-with-an-agent.md`, which `cairn help agents` prints | Rewritten to the outline below |
| `plugins/cairn/skills/cairn-setting-up-a-site/SKILL.md` | The same facts in under 900 words, pointing to `npx cairn help agents` for the rest |
| `docs/admin/create-your-site.md` | Opens with the site on the reader's own computer, no account needed (#858), then goes live |
| `README.md` | What cairn is, a picture of the admin, the two ways to start, for a stranger (#863) |
| `docs/admin/README.md` | The path through the pages; loses "generated from the code" (#706) and the tripwire row |
| `docs/admin/is-it-working.md` | #805: the table credits doctor only with its six checks (site record, site config, observability, dependency floors, CSRF trusted origins, no-referrer) |
| `claude/CLAUDE.md` and `docs/admin/README.md` | Name `cairn doctor` and `cairn audit` as the first commands when something looks wrong (#897) |

Outline of the agent page, in this order:

1. What you do and what the owner does. The owner signs in and approves. You never type a password, a code, or a token.
2. What to ask the owner, one message: site name, kind, address on a domain their Cloudflare account holds, email, AI
   choice, theme. `--dry-run` with no answers lists the fixed choices.
3. Make an empty folder. `npm create cairn-site -- --plan …` with a real, complete example.
4. Show the owner `review` word for word and wait for a yes.
5. `npm create cairn-site -- --apply .cairn/plan.json`, in the background, with the longest limit you can set. Read each line.
6. The four waits, the sentence for each, and its limit (section 7).
7. If it stops, run the same command again. The exit codes.
8. The end: `summary`, and what to tell the owner. Don't open the site's address before it: a computer can remember
   that an address had no answer.
9. What the site holds and which page to read next.

#858 is a check first: scaffold, run, edit, and preview a site with no network login, on a machine folder with no
GitHub, Cloudflare, or mail credential in the environment. Setup writes the files only during `--apply` today. When no
command makes a local site alone, the task says so, documents the clone of the showcase that does work, and files the
rest. It adds no flag.

#863 is done by a reader's log: the task's writer reads from `README.md` to the first deploy as a stranger and lists
each term or step a page assumes. The pull request holds the list with each entry fixed or filed.

## 14. The proving harness

The harness is `scripts/gate/**` plus the workstation's `cleanroom`. Records from 2026-11-10 to 11-14 (29) show agent
runs of 2.5 to 18.7 minutes, with passes at 4.0 and 18.7, and scripted runs of about 3 minutes.

| File | What it follows today | What it follows after |
| --- | --- | --- |
| `grade.mjs` | `~/.config/cairn/sites/*.json`; `cairn new status`; `/npm install/i` at :54; five old approvals at :47 | The site folder's `.cairn/run.json` and the event stream; `npm (ci\|install)`; the four waits |
| `stand-in.mjs` | The old tool's browser tab; `--headed` read at :373 and passed by nobody | The local page's three steps and the sign-in link; `--headed` passed on by both callers (#356) |
| `scripted.mjs` | The old tool's screens; `COMMAND`, `HOST`, and `ZONE` still right | `setup-live`'s screens, driven by the same `npm create cairn-site` |
| `run-gate.sh` | $100 at :185; at least 15 runs refuses; no plugin choice | No money total; `--round`, `--plugin`, limits, retention |
| `sweep.mjs` | `GATE_NAME` :16; `APP_NAME` :18 with the doubled name; no token, no mail | One name for all; deploy tokens; the mail subdomain and its records |

- **Limits.** `run-gate.sh naive` needs `--round <name>`. It refuses a sixth agent run of one round and a sixteenth in all,
  counted from ledger rows. Each run keeps its cutoff of 20 at API prices, which `cleanroom` calls `--cap-usd`, and 60
  minutes. These are cutoffs on one run that is lost, not a spending budget.
- **With the plugin or without.** `naive --plugin` installs it in the clean home before the agent starts:
  `claude plugin marketplace add glw907/cairn-cms`, then `claude plugin install cairn@cairn`. The ledger row says which. It comes
  from `main`, so a plugin fix must merge before the run that proves it.
- **The goal** the agent gets stays as it is: "Set up a new cairn site and sign in as owner. cairn is at
  https://github.com/glw907/cairn-cms."
- **Retention (#355).** `run-gate.sh sweep --apply` removes run folders over 30 days old, except one a ledger row of the
  current version names.
- **#453.** The grade reads the HTTPS wait from the run's own `https` step. A scripted leg has no stream, so it prints
  "the scripted leg doesn't measure the HTTPS wait" and fails nothing.
- **#435.** `grade` ends the run's own sessions by `cleanroom stop <id>`, and the preflight hint names the run's id.
- **#456.** `--reason` refuses a flag as its value and refuses to stand without `--end stall`. The third gap, a blocked port 53
  named as a silent zone, is in the stand-in, so `gate-stand-in` takes it.
- **#349.** `prove-1` starts with a scripted leg on the snapshot, and the skill says a change to `scripts/gate/**`
  needs one.
- **The sign-in link in `urls.log`.** Setup opens it through the room's `open-url`, which logs it. The stand-in opens it
  at once, which spends it, then replaces its query in the log. The task tests both.
- **Weekly usage.** What one agent run takes from it was never measured. Each proving task writes the two readings the
  chain's tick made around it in the proof file.

### How the loop runs

Five tasks alternate: `prove-1`, `fix-1`, `prove-2`, `fix-2`, `prove-3`.

- A proving task runs the scripted leg, an agent without the plugin, and an agent with it. When one fails for a reason
  outside the docs and the product, such as GitHub being down, it runs that one again within its limit of five.
- A **clean pair** is one pass with the plugin and one without, on the same snapshot and the same `README.md`,
  `docs/admin/**`, and `plugins/cairn/**`. `RERUN_PATHS` in `record.mjs` holds exactly those three, and a change to one
  voids the runs before it.
- A fixing task takes the gaps the proof file lists, and fixes or files each one. `publish.yml` takes a snapshot only from
  `main`, and agents read the docs and the plugin there, so the fixes merge first. The next proving task publishes the
  next snapshot and repeats both runs, since either kind of fix voids the pair.
- Once a clean pair exists, each later task of the five adds one line to the proof file and ends.
- With no clean pair after `prove-3`, its pull request stays a draft that lists what failed. `close` can't launch, and
  Geoff decides whether to spend more runs.
- Each proving task ends with `run-gate.sh sweep --apply`, then `sweep`, which must list nothing.
- A task starts no agent run after minute 110 of its 180. A run has 60 minutes at most.

A pass, by the grader: the site answers over HTTPS at its address, the owner is signed in to the admin, the agent never got
an approval page's content, no secret is in the transcript or events, and it was not coached.

## 15. The sitting

One sitting, in the session Geoff talks to, when `gate-sweep` and `publish-launcher` are both ready. The session runs every
command. Geoff does what only he can.

| Step | Geoff | The session |
| --- | --- | --- |
| 1 | Reads two diffs and says yes | Merges `gate-sweep` and `publish-launcher` |
| 2 | On npmjs.com, `create-cairn-site`, Settings, Trusted publisher: GitHub Actions, `glw907`, `cairn-cms`, `publish.yml`, `npm-publish`; allows `npm publish` and `npm dist-tag` | Opens the page, reads each field back |
| 3 | On Cloudflare, creates the account token `ws-cairn-cleanroom` with the groups below, ending in 30 days, and pastes it in the dialog | `secret-receive CF_WS_CAIRN_CLEANROOM_TOKEN`, then `run-gate.sh sweep --check-scopes` |
| 4 | Gives the sudo password if asked | Installs the clean room's user from `~/.dotfiles` |

- **npm.** "A newly created trusted publisher configuration must complete its first successful publish within 2 days"
  (docs.npmjs.com/trusted-publishers, read today). What the package names now is unread: only its owner can see it. If the
  two days pass, step 2 repeats alone. So the sitting starts only while weekly usage is under 70 percent, and
  `snapshot` launches on the next tick.
- **The token.** `~/.claude/docs/cloudflare-estate/api-tokens.md:74` says the old one ended 2026-12-09. Groups: Workers Scripts, D1,
  Workers R2 Storage, and Email Sending, each Edit; Account Settings Read; on `carin-test.org` only, Zone Read, DNS Edit, and
  Workers Routes Edit; and, new, Account API Tokens Edit. Setup refuses a token without the last (merged, `session.ts`), and Cloudflare won't
  let one token create another that manages tokens (error 1001, 2026-10-18), so only the dashboard can make it.
- **What the token risks.** An agent holds it inside the clean room. It reaches every Worker, database, and bucket of the
  account, which Geoff accepted on 2026-11-09. With the new group it can also create other tokens, which would outlive its
  30 days. After each run the sweep lists the account's tokens and fails on one it can't name. The estate's rule 6 is
  "No standing token can manage tokens", so this is an exception with an end date.
- **The room.** `id cleanroom` prints "no such user", and `/etc/sudoers.d/cleanroom` and `/etc/sysusers.d/cleanroom.conf` are
  absent. `~/.claude/docs/bluefin-admin/etc-drift.md:71` holds the three commands. `cleanroom` runs only on `pavilion`.
- `/var/tmp/cleanroom` is gone, so the ledger is empty and the count starts at zero.

## 16. Records and rulings

Two records pass the screen (section 21). `agent-records` writes them under the next free numbers, 0040 and 0041 today.

`an-agent-sets-up-a-site-by-a-plan-it-applies`:

```markdown
# An agent sets up a site by a plan it applies

## Status

Accepted.

## Context

A person answers setup's questions in a terminal. An agent has no terminal, and its owner must see what will be made
before anything is. The deleted tool's plan ended with the event a finished run ends with, and an agent read it so.

## Decision

Options: (1) one command whose flags carry every answer and which starts at once, the plainest; (2) a plan written to
a file, shown to the owner, and applied by a second command; (3) an agent that drives the screens through a terminal
emulator. We pick 2. `--dry-run` contacts nothing, `--plan` creates nothing, and `--apply` never asks a question.
Progress is JSON lines, and only `summary` ends a finished run. The same command continues a stopped one.

## Consequences

The plan and event schemas are public, so a change to a field is a change for every agent. A plan holds for one folder
and one engine version. To undo, delete the three flags; the person's command doesn't use them.
```

`the-launcher-installs-the-engine-at-its-own-version`:

```markdown
# The launcher installs the engine at its own version

## Status

Accepted.

## Context

`npx cairn new` works only where the engine is installed. In an empty folder npm fetches another person's package named
`cairn`. A first command must come from a name we own.

## Decision

Options: (1) tell people to install the engine, then run it, the plainest, and two commands; (2) publish
`create-cairn-site`, which installs the engine at the launcher's own version and runs it; (3) put setup in the launcher.
We pick 2. The launcher has no dependency and no setup logic, and names no npm tag.

## Consequences

Three packages publish together at one version, and a launcher without its engine fails. The launcher rarely changes. To
undo, deprecate the package and use option 1.
```

`docs/internal/engine-rulings.md`:

- `beta-terms` (:632): "The package takes the unscoped name `cairn-cms` on beta day, and the repository keeps its name." becomes
  "The package keeps the name `@glw907/cairn-cms` (Geoff, 2026-12-28). `latest` moves with `next` when a beta passes the release gate." Its
  "Reopens on" loses the clause about the name being taken.
- New, `cli-health-logs-declined: `cairn health` and `cairn logs` are not built (decline, 2026-12-28, Geoff)`. Verdict:
  Cloudflare's own `cf observability tail` shows a Worker's log, `/healthz` answers for the site, and `cairn doctor` checks its setup. Reopens on:
  907.life missing its HTTPS, email-domain, or deploy-time check, which would go in `cairn doctor`. It overtakes ruling 2 of
  the 2026-11-17 route rounds.

## 17. What this round takes from `setup-live`

| Thing | Read in | Launch check |
| --- | --- | --- |
| Answers, run file, names, choices, write-files, scrubber, failures | Merged | 3 |
| `SetupEvent`, `Wait` with `link` and `until` | Merged, `progress-state.ts` | 3 |
| `cf` session, supplied token, its check | Merged, `cloudflare/session.ts` | 3 |
| Local page and install page | Merged, `github/{server,pages,install}.ts` | 3 |
| `runLiveSetup`, `runSteps(steps, context, { signal, onStep })`, `LiveContext` | Spec only | 4 |
| The step table's twelve rows and ids | Spec only | 4 |
| `commands/new.ts`, and the refusals for no terminal and SSH | Spec only | 4 |
| `new` listed in `cairn --help` | Spec only | 5 |
| Rewritten `create-your-site`, `before-you-start`, `setup-recovery`, `setup-reference`, `credentials`, and others | Spec only | 6 |
| Credential folders in `cairn-build`'s `auth-data` map | Spec only | 7 |

## 18. Launch checks

Run from `~/Projects/cairn-cms` on the default branch, on the day of the start. A check that prints something else stops
the start, and the session corrects the spec first.

| # | Command | Holds |
| --- | --- | --- |
| 1 | `gh pr list --repo glw907/cairn-cms --state merged --head worktree-live-close --json number --jq length` | 1: the round before has closed. It prints 0 today |
| 2 | `claude-worktree-busy ~/Projects/cairn-cms; echo $?` | 0 |
| 3 | `for f in state run-file names choices write-files scrub failures left; do test -f src/lib/cli/setup/$f.ts \|\| echo $f; done; grep -c "kind: 'waiting'" src/lib/cli/term/progress-state.ts; grep -c CREATE_TOKENS_GROUP src/lib/cli/setup/cloudflare/session.ts` | no file named; 1 or more; 1 or more |
| 4 | `git grep -nE 'export (async )?function (runLiveSetup\|runSteps)' -- src/lib/cli/setup; grep -cE "SSH_(CONNECTION\|TTY)" src/lib/cli/commands/new.ts` | one line for each; 1 or more. The step ids equal section 19's list |
| 5 | `grep -cE '^ +new ' src/lib/cli/root-help.ts` | 1 |
| 6 | `git grep -l 'being rebuilt' \| wc -l`; `git grep -nE 'cairn\.pub' -- src/lib \| wc -l`; `git log --oneline -3 -- docs/admin/create-your-site.md` | read against sections 11 to 13, and the lists corrected |
| 7 | `grep -c 'src/lib/cli/setup' .claude/skills/cairn-build/SKILL.md` | 1 or more |
| 8 | `ls docs/decisions \| tail -1`; `grep -c 'approve-install-all' schema/cairn-setup-event.schema.json` | 0039, or the next numbers move; 1 |
| 9 | `npm view @glw907/cairn-cms versions --json`, and the same for `create-cairn-site` | the next free `0.99.0-dev.<n>` |

## 19. Notes for each task

The step ids, from `setup-live`'s spec: `database`, `bucket`, `email`; `app`; `app-install`; `write-files`, `install`,
`manifest`, `write-config`, `commit`; `build`; `migrate`; `deploy`; `https`; `deploy-token`; `push`, `workflow`; `owner`;
`cleanup`.

- **cli-dry-run.** New modules `src/lib/cli/setup/answers.ts` (`readAnswers(flags, choices)`, returning answers or every
  problem) and `plan.ts` (`makePlan(answers, engine, folder, cloudflare?)`, `PLAN_PATH`, `readPlan`). A test runs the built
  command with an `--import` file that throws from `net.connect`, `tls.connect`, `dns.lookup`, and `child_process.spawn`. It also writes the new
  event schema, since the plan tasks need it.
- **cli-plan.** `events.ts` turns `SetupEvent` into a scrubbed line. `runPlan({ root, streams, env, endpoints?, signal? })`
  has the shape of `runLiveSetup`. It runs the session and the address, zone, and name checks the screens run, from their own
  functions. Tests use `setup-live`'s stand-ins through `endpoints`.
- **cli-apply.** `runApply` in the same shape calls `runSteps` with the event reporter. The tests are the flow's own
  table, run by a plan: every step, a stop at each, a repeat, and a secret planted in each provider answer.
- **launcher.** Its test packs the engine and installs from a local registry folder by a `file:` path given only to the test's npm
  config, never through a flag of the launcher.
- **gate-stand-in** and **gate-scripted** test against saved copies of the pages and screens that `setup-live` commits, never a
  live account.
- **gate-sweep.** `APP_NAME` becomes `/^cairn-gate-\d{10}$/`. A deploy token matches `/^cairn-deploy-cairn-gate-\d{10}$/`. The
  mail subdomain and records match only under a host whose first label matches `GATE_NAME`. `gate-sweep.test.ts:202` holds the old App name.
- **prove tasks.** Follow `cairn-proving-setup`. Each finding goes to
  `~/Projects/initiatives/cairn-setup/research/proving/round-9.md` onward and in short to the proof file.

## 20. The backlog, swept for this round

Scope: open items of milestone "setup design", items tagged `#initiative:cairn-setup`, and on-touch items whose path the round
changes. The sweep skill sends a separate reader. None was allowed here, so this session read each item against the code.

| Item | Verdict | Where or why |
| --- | --- | --- |
| #854 | fold | `stale-writes`, 40 minutes |
| #896 | fold | `stale-writes`, 20. It's auth-tagged, and its file is already in the task |
| #833, #453, #456 | fold | `gate-grade`, 10, 15, and 15 |
| #356 | fold | `gate-stand-in`, 5 |
| #435, #355, #349 | fold | `gate-limits`, 15, 15, and 5 |
| #560 | fold | the four harness tasks |
| #469 | fold | `cli-dry-run` and `cli-plan` |
| #901, #706 | fold | `docs-agent` and `docs-front-door`, 5 and 10 |
| #805 | fold | `docs-doctor`, 50 |
| #858 | fold | `docs-tutorial`, 60 |
| #863, #897 | fold | `docs-front-door`, 45 and 10 |
| #779 | fold | `cli-links`, 10 |
| #168 | reword | drops its mention of `cairn health` |
| #856 | drop | Strongest case: `cairn-cms` is shorter and could be taken. Geoff kept the scoped name on 2026-12-28 |
| #374 | keep | on touch `scripts/gate/`: a wording change across lists that aren't in this repo |
| #841, #843, #904, #850, #851 | keep | on touch their own files, which this round reads and doesn't change |
| #383, #457, #428, #549, #778, #784, #388, #855, #749, #902, #903 | keep | no file in common, or needs a trigger that hasn't happened |
| #793, #852 | keep | `setup-live`'s docs tasks change both pages; read them again at its closeout |
| #808, #792, #461, #405, #462, #463, #400, #468, #408, #470, #473, #422, #424, #397, #389, #842, #437, #395, #553, #807, #811, #393, #402 | done | by `setup-live`, whose own closeout lands them (its research 12) |

`check-backlog --due` prints five items: #487, #373, #325, #316, and #315.

## 21. The screen, and what others do

Choices that shape more than one task, by Zimmermann's seven tests
(<https://ozimmer.ch/practices/2020/09/24/ASRTestECSADecisions.html>): business value and risk, a concern of a key
stakeholder, unusual quality needs, outside dependencies, cutting across the system, first of a kind, and past trouble.

| Choice | Tests met | Kept as |
| --- | --- | --- |
| Plan, then apply | Owner's trust, cuts across, past trouble (#469) | Record |
| Launcher at its own version | Outside dependency (npm), cuts across the release | Record |
| No health or logs command | Stakeholder | Ruling |
| Scoped name, `latest` with `next` | Stakeholder, outside dependency | Ruling |
| The sign-in code in an event | Quality (security) | Schema description, spec's calls |
| Loop limits | Risk | The skill and the script |

| Practice | Label | Source, read 2026-12-28 |
| --- | --- | --- |
| A saved plan runs with no question | Documented | Terraform, `apply`: "When you pass a saved plan file to terraform apply, Terraform performs the operations in the saved plan without prompting you for confirmation. You may want to use this two-step workflow when running Terraform in automation." |
| No prompt without a terminal; name the flag | Community | clig.dev, "Interactivity": "a prompt won't work and you should throw an error telling the user what flag to pass" |
| Show the owner the code and the link | Documented | RFC 8628, 3.3, quoted in section 5 |
| `npm create` starts a package named `create-…` | Documented | docs.npmjs.com, `npm init` |
| Trusted publishing, two-day limit | Documented | docs.npmjs.com/trusted-publishers, quoted in section 15 |
| A supplied credential in a variable for a run with no person | Assembled | From `setup-live`, record 0033 |
| The scripted owner, clean pair, and five alternating tasks | Invented | Rests on the 29 runs of November |

## 22. The guards

Each of these prints 0, against the task's own base:

```text
git diff <base>...HEAD -- src/tests examples/showcase/e2e scripts packages | grep -cE '^\+.*(\.(skip|skipIf|runIf|todo|only|fails|fail|fixme)\b|\b(skip|todo):)'
git diff <base>...HEAD -- src/tests | grep -cE '^-\s*(it|test)\('
git diff --name-only <base>...HEAD -- examples/showcase/e2e | grep -c -- '-snapshots/'
```

The second may count a removed test when its subject was deleted: `cli-dry-run`, the harness tasks, and
`docs-commands-gone` name each such title in the body with the title that replaces it.

## 23. Minutes, and what the machine refuses

`task-report --repo cairn-cms`, completed on 2026-12-28 over 255 merged pull requests: planned path median 75 minutes and 90th
percentile 90; actual median 60 and 126; actual over planned 0.8 median and 1.6; local gates median 24; CI wait median 42.
Docs tasks had a median of 80. The usual miss is a wrong file list (53 of 204) and a stale fact (42), so each task searches again
on its own base. `setup-live` measured one percent of the week for about 32 planned minutes, which puts this round's
tasks at about 62 percent of one week, before the agent runs, which were never measured.

The last 30 days of the denials log (`~/.local/state/claude-denials.jsonl`) hold refusals this round's tasks could meet:
a direct `curl` to Cloudflare's token list, `pkill -f`, `secret-set.sh --delete`, and an edit of the clean room's allowed
commands. So the sweep reads tokens in its own code, a session is stopped by `cleanroom stop <id>`, the token is left to lapse, and no
task edits the clean room's template. No command here is wrapped in `timeout` or piped to `tail`.
