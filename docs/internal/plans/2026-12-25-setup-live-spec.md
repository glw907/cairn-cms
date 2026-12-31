# Approve round `setup-live`: `cairn new` creates a real site

Initiative: cairn-setup
Status: done 2026-12-30, approved 2026-12-25 (Geoff: "approved", to the spec with all three questions at their drafted yes)
Merge rule: deviation
Next: docs/internal/plans/2026-12-28-setup-agent-spec.md

This round makes `cairn new` do the real work. Today its screens run on sample data and the command is hidden.
After this round a person runs `npx cairn new` in an empty folder, signs in to Cloudflare once, approves three
GitHub pages, and ends with a site live at their own address and a sign-in link for its admin. A run that stops
partway continues when the command runs again. The round is 29 tasks and 1,855 planned minutes. Twenty-six merge
without you. Three wait for you: `live-look`, a page of the new screens; `live-run`, one sitting in which setup
runs on `gate.carin-test.org` in your own Cloudflare account and on the `glw907-test` GitHub account, and you
approve Cloudflare's page twice; and `live-paths`, one line in a file
under `.claude/`. The docs and the line in `cairn --help` wait on the live run. Approval covers the tasks and
their tiers, nine records (0031 to 0039 today), the calls at the end, and the backlog and roadmap edits.
`2026-12-25-setup-live-research.md` ("research") holds the evidence, measured at
`5c5f088c663041ed1d7eced435fd0d6a2d3f3f6c`.

## Questions for Geoff

Geoff approved all three at their drafted option on 2026-12-25.

1. **May the live run install a dev snapshot of the engine from npm?** GitHub's first workflow run installs the
   engine from npm, and no published engine has the `cairn` command (#841), so no local copy can prove the push.
   A snapshot is `0.99.0-dev.<n>` on the `gate` tag, published at the sitting. It takes no version bump, tag,
   GitHub release, or changelog heading, and `latest` (0.98.0) and `next` (0.99.0-rc.4) don't move. Your rule of
   2026-11-09 is that a proving round tests a dev snapshot, never a release candidate. Drafted: yes. Passed over:
   a local tarball, with which the workflow run fails and the push goes unproven.
2. **May the credential code merge as Show tasks, with the path map changed last?** `cairn-build`'s path map
   decides which folders wait for your merge, and the workstation's merge script follows it. With the new
   credential folders in the map from the start, sixteen tasks would each stop for you, and merge terms can't lift
   that in this repo (research 11). Drafted: yes. Each of the sixteen is read by
   `standards:web-auth-security-reviewer` and shows its tests failing first. `live-paths` adds the folders after
   the live run, and from then on every change there waits for you. Passed over: the map first, and sixteen more
   stops.
3. **May the chain start past the slow CI job again?** The launch check refuses when a job took over 80 percent of
   its time limit in any of its last ten runs. `theme-catalog` did so once, in a failed run on 2026-12-25 that took
   36 of its 40 minutes. The other twelve runs measured took 21 to 32 minutes (research 13). That run may have
   dropped out of the last ten by the start. Drafted: yes, by the waiver under "Launch", where the start still checks
   that the newest run of each workflow passed. Passed over: wait for it to drop out.

## What changed since you saw the design

- The app's key rests in a private file in the site's folder, as you chose, where the design had used the
  keychain. A key vault is stronger, and GitHub says so (research 15). The file is acceptable because of its
  rules, each with a test: it is created private in one step, written only after git ignores it, refused when a
  link sits at its path, never shown, and deleted when the site is live. Deleting it doesn't revoke the key,
  since the site holds the same key.
- The file is `.cairn/app-key.json`, not the `.pem` you were told, because `cf deploy` takes a secret only from
  a secrets file (research 5).
- `cf` becomes a dependency the engine installs, so setup can sign in before the site has its own packages.
- The three GitHub approvals start from one local page that setup serves, and each shows as a waiting row.
- Setup asks the address on the domain screen. The sign-in email starts as the Cloudflare account's and can be
  changed at Review.
- A taken name gets no `-2` suffix. Setup stops before Review and says which name is taken.
- A repository the owner named differently is used as it is, and setup says so.
- The first commit's author is the owner's GitHub noreply address.
- The deploy token has no expiry. The finished screen says what it reaches and how to revoke it.
- Setup writes the owner's first sign-in into the site's database and opens the link, so the owner doesn't wait
  for the first mail.
- When GitHub's first deploy fails, setup reports it and finishes, since the site is already live from the
  owner's computer.
- Setup refuses to run over SSH, because GitHub sends each approval back to a browser on the same computer.
- Welcome deletes the old wizard's records, which hold secrets, after it says so.
- The live run needs a second Cloudflare approval from you, for removal, and the snapshot of question 1.

## Intent

"I'd like to continue to progress cairn towards a beta release, and I'm wondering if there's work we could do in
paralell to the setup-screens chain." You chose "1", the design now and the build after that chain. On the deploy
token you chose "1": setup creates it, and you were told it "covers every Worker in the account". On the
repository you chose "1": the owner creates it first, and when the install is too wide, "setup spots it, removes
the install, and reopens the page with the right repository selected". On the key file: "1, assuming that's
reasonable security practice." Research 15 holds what the vendors say on that. Shown the whole design, you
answered "No. This sounds good and you can continue.", which settles the design and approves neither this spec
nor a merge. Standing: "build straight to the target", and "a polished, clean, and beautiful codebase".

Goals: the provider calls for Cloudflare and GitHub, each behind one module; the steps that join them to the
screens; the sign-in, domain, finished, stopped, and resumed screens; one proven run on the test accounts; the
admin pages rewritten for the new flow; and `new` in `cairn --help`.

A Cloudflare token in `CAIRN_CF_SETUP_TOKEN` replaces the Cloudflare sign-in and nothing else. Setup checks it
first, uses it to create the deploy token, and never stores it. The three GitHub pages still need a person at a
terminal, so a run with no person waits for the second spec's flags.

Non-goals: an agent driving setup (`--json`, `--plan`, `--apply`, `--dry-run`), the `npm create cairn-site`
package, and the proving tests, which are the second spec; `cairn health` and `cairn logs`, the third; a version
bump or a release; setup on macOS or Windows proven by a run.

The round fails, even green, if a secret reaches the screen, a log, git, or any file but the key file; if a
stopped run can't continue; if setup leaves something at a provider that it doesn't name; if `cairn --help` shows
`new` before the live run passed and the pages are true; or if a test is loosened.

## Approaches

1. The pick: steps under the runner that exists (record 0022), with one module that starts `cf` and one HTTP
   client for GitHub. Each provider call is a small module tested against a stand-in.
2. Call Cloudflare's REST API with the session's token. Setup would hold that token itself and rebuild what
   `cf deploy` does.
3. The `gh` command and a personal token for GitHub. It adds a sign-in and a token far wider than one repository.
4. One large task for each provider. Each would pass 90 minutes, and the two would share files.

Research 6 and 7 give the options for each call.

## When it goes wrong

- A stand-in differs from the provider: tests pass and the live run fails. You say "send back" with what failed,
  the fix lands on that task's branch, and the docs and the help line wait for a passing result (research 10).
- The live run stops partway: the run sheet's removal list is run, and the sheet names anything left on the test
  accounts.
- A secret shows in a capture, a log, or a pull request: the chain stops, and the credential is revoked on the
  test account before anything else.
- The running chain's last tasks differ from what research 13 assumes: the launch checks print another value, and
  the session that launches tells you before it arms the loop.
- `cf` 1.4.0 breaks a made site: `live-cf-run` fails its Copies row and ends as a draft, and the `cf` tasks wait.
- A task passes 400 lines outside its exempt paths: it finishes whole and waits for your merge.
- The security reviewer returns "fix" twice: the task ends as a draft, and its children wait.
- The snapshot fails to publish: the live run doesn't start.
- Usage reaches 85 percent of the week: running tasks finish, and nothing launches. The round spends about 58
  points at 32 planned minutes a point, and no Fable.

## Mechanisms and assumptions

Research 3 holds each measurement, and research 15 each vendor's words. Seven assumptions carry more than one
task:

1. The stand-ins answer as the providers do. This is the least proven: the replies of `cf`'s list calls are
   written from its help text and source, not from a recorded call. `live-run` is the first real test.
2. `cf` runs as a child with a withheld environment, a named profile, and the keychain (measured at 1.4.0).
3. GitHub's manifest flow returns to a loopback address, and the app's own JWT can list, check, and delete an
   install (measured).
4. `cf deploy` takes the key from a JSON secrets file (read in its help; the trial used a dotenv file).
   `live-cf-deploy` meets it against the stand-in, and `live-run` for real.
5. A lookup over HTTPS and a TLS dial show when the address answers (measured once; the time from deploy to
   answer isn't, and `live-run` records it).
6. A sign-in row written with `cf d1 query` is one the site accepts (read in `src/lib/auth`; `live-seed`'s
   integration test proves it on the migrated schema).
7. A step with a `done` read and a `run` continues a stopped run (proven by the five local steps).

Unmeasured, with the task that meets each first: a member without the token role (`live-cf-token`, stand-in
only), several accounts (`live-screens-accounts`), a computer with no keychain (`live-cf-session`), an address
that has a record (`live-cf-resources`), and the label of Cloudflare's API-token switch (`live-run`). macOS and
Windows meet no task, and the closeout files an item.

## Records

From research 9, each `Accepted`. `live-records` writes nine under the next free numbers, 0031 to 0039 today:
the run file, which adds to record 0022; the app's key file; the deploy token and its reach; GitHub set up by the
owner's repository and the app alone; the `cf` profile as setup's session; the first deploy from the owner's
computer; the address lookup over HTTPS; the owner's first sign-in; and one client and one scrubber for every
provider call. It also rewrites the ledger entry `scope-verdict-setup-token`.

## Every task

The tick launches each fenced block byte for byte. The gate and reviewers are `cairn-build`'s. Only `live-paths`
changes an Ask-only path, and it is an Ask task, so this spec needs no merge terms. These rules bind every task:

- `<base>` is the full SHA of `HEAD` before the first edit, and `<n>` is the pull request. `$T` is a new folder
  under `$HOME/.cache/cairn-tmp`, removed at the end. Set `TMPDIR` there only for a run that makes a site copy.
  `<node>` is what `command -v node` prints.
- Set the worktree up with the whole line in `cairn-build`, the showcase install included.
- `S` is `~/.local/state/cairn-setup-live`. `P` is `docs/internal/plans/2026-12-25-setup-live-proof.md`, and `L`
  is `docs/internal/plans/2026-12-25-setup-live-run.md`.
- Research is the design: section 5 for the steps and files, 6 and 7 for each call, 8 for every word a person
  reads, and 10 for each module's shape. A string research 8 lacks is written in the same voice and listed in the
  body. A task reads its parents' merged code for exact signatures.
- No task but the sitting of `live-run` reaches a provider, signs in, or holds a real credential. Tests run
  against the stand-ins of research 5. Only the `endpoints` argument points code at a stand-in: no environment
  variable and no flag does.
- "Never use the `glw907` account for tests, never touch the Cloudflare Workers and Pages GitHub App installation
  on `glw907-test`, and never defeat a bot or Turnstile challenge."
- Keep added plus deleted lines outside the `Exempt:` paths under 400. If it can't be, finish it whole, never
  drop a test, and say so in the body.
- A row that names titles holds when `grep -c` of each title in its file prints 1 and `npx vitest run <file>`
  exits 0. A test checks behavior, never a whole screen's text, except in `live-unhide`. No task renames a title
  that exists or commits a file named in research 14.
- Each new module in `src/lib/cli/term/` is exported from its `index.ts`. A screen takes functions and starts no
  program.
- Each screen follows research 8, "The page", which round `setup-format` built. The title row, stage line, key
  line, heading, callout, link, and code span come from `rows.ts` and the look, and no screen draws its own.
  `openTerminal` returns a promise.
- No task changes `scripts/checks/**`, `scripts/gate/**`, `scripts/release/**`, `.github/**`, `schema/**`,
  `src/lib/github/**`, `src/lib/auth/**`, or a migration. No code task changes a page under `docs/admin/**` or
  `docs/editors/**`. None writes `BACKLOG.md` or `docs/STATUS.md`, and only `live-close` writes `CHANGELOG.md` or
  `MIGRATION-NOTES.md`. Each body has a `## Changelog` line for it.
- A message a person reads goes through `register-check`. Research 14 lists the commands a session is refused.

Rows every table names by these words:

- **Gate**: `cairn-pass` "Gates", on the final commit, prints `gate exit: 0`.
- **Guards**: the three commands of research 14, "The guards", each print 0.
- **Revert proof**: each title so marked fails with its subject reverted, one quoted run for each.
- **Checks**: `npm run check:dead-code && npm run check:layers && npm run check:errors` exits 0.
- **Copies**: `npm run package`, then `TMPDIR=$HOME/.cache/cairn-tmp npm run test:site-copies`, exits 0 on the
  final commit.
- **Credential**: the body says what each Revert-proof title guards, and quotes the accept of
  `standards:web-auth-security-reviewer`, which read the diff against the trust list of research 5, "Transport".
- **Pages**: the body shows `git grep -n` over `docs/admin docs/editors skills` for each command, file, and
  condition the task adds, and names the docs task that changes each hit, or says there is none.
- **Shot `<name>`**: after `npm run package`, `kitty-headless-shot -o $T/<name> -s 80x24 -c "distrobox-host-exec
  <node> $PWD/scripts/lab/term-screens.mjs <name>" sleep:2 shot:s key:ctrl+c sleep:1 shot:after` exits 0, and
  `grep -c '<words>' $T/<name>/s.ansi` prints 1 or more for the words the row gives.
- **Review**: the body's `task-score` reads `"verdict":"accept"` with `reviewedSha` equal to `git rev-parse HEAD`.
- **Body**: `gh pr view <n> --json body --jq .body | grep -cE '^#+ *(For Geoff|Before merge)'` prints 0.
- **CI**: `gh pr checks <n>` exits 0.

## Tasks

Stops: `live-look`, `live-run`, and `live-paths`, your merges. Five tasks wait on `live-run`: the two docs tasks,
`live-unhide`, `live-paths`, and through them `live-close`. Nothing waits on `live-paths`.

`live-records` and `live-screens-accounts` launch at the first tick. The provider modules follow in two lines, one
for Cloudflare and one for GitHub, and meet at the steps. The longest path before the live run is 675 planned
minutes, about 11 hours at last round's pace (research 11), and 160 follow it. If the night runs long,
`live-shots`' fix round drops first and its findings come to you unfixed. A task marked "credential task" holds
the Credential row.

### Write the records, the conditions, and the ledger entry

Name: live-records
Tier: show
Files: `docs/decisions/**`, `docs/internal/engine-rulings.md`, `src/lib/diagnostics/conditions.ts`, `knip.jsonc`, `src/tests/**`
Exempt: `src/tests/**`, `docs/decisions/**`
Parent: none
Launch: Sonnet at medium

Minutes: 50, time clause 100. Risk class `ordinary`. Research 9 has the nine records and the ledger entry word
for word, and research 8 the sixteen conditions. Every later task throws a condition this one registers, so no
other task shares `conditions.ts`. The knip entry lets modules land before a command reaches them (research 4).

```text
Load `cairn-pass`. Build task live-records of docs/internal/plans/2026-12-25-setup-live-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Records | `ls docs/decisions \| grep -cE -- '-(setup-keeps-what-a-run-learns\|the-app-key-lives\|setup-creates-the-deploy-token\|github-is-set-up-by\|the-cf-profile-is\|the-first-deploy-runs\|setup-looks-the-address-up\|setup-writes-the-owners-first\|every-provider-call)'`; each file is research 9's text under the next free number, `Accepted` | 0 | 9, and `diff` of each against research 9 shows the number alone |
| 2 | Ledger | `grep -c '^## scope-verdict-setup-token' docs/internal/engine-rulings.md`; `grep -c '^## scope-verdict-setup-token: .*(accept, 2026-12-25' docs/internal/engine-rulings.md`; `npm run check:rulings-format` | 1; 0; `OK`, 66 entries | 1; 1; `OK`, 66 entries |
| 3 | Conditions | `grep -c "^  'setup\." src/lib/diagnostics/conditions.ts`; `npx vitest run src/tests/unit/conditions.test.ts` | 4; passes at a count of 53 | 16 more than at `<base>`; exits 0 with the count raised by 16 |
| 4 | Words | each new condition's id, title, and remediation against research 8, "Conditions" | none | equal, word for word, and the body says so |
| 5 | Knip | `grep -c 'setup/\*\*' knip.jsonc` | 0 | 1, under a comment that `live-command` removes it |
| 6 | Checks, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 100 minutes.
```

### Run `cf` from one module, at 1.4.0

Name: live-cf-run
Tier: show
Files: `src/lib/cli/setup/cloudflare/run.ts`, `src/lib/cli/site/child.ts`, `packages/cairn-cms-dev/src/media-seed/child.ts`, `src/lib/scaffold/owner.ts`, `package.json`, `package-lock.json`, `examples/showcase/package.json`, `examples/showcase/package-lock.json`, `src/tests/**`
Exempt: `src/tests/**`, `package-lock.json`, `examples/showcase/package-lock.json`
Parent: live-records
Launch: Opus at medium

Minutes: 80, time clause 160. Risk class `ordinary` by the map; credential task. Research 5, "Where credentials
come from", and research 10. The bump from `cf` 1.2.0 follows `standards:dependency-upgrade`, and `cf` moves to
`dependencies` so the engine's copy exists before a site has packages. It also writes the Cloudflare stand-in.

```text
Load `cairn-pass`. Build task live-cf-run of docs/internal/plans/2026-12-25-setup-live-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Pin | `grep -c '"cf": "1.4.0"' package.json examples/showcase/package.json`; `grep -c "cf: '1.4.0'" src/lib/scaffold/owner.ts`; `node -p "require('./package.json').dependencies.cf"`; `npm run check:package` | 0 each; 0; `undefined`; exits 0 | 1 each; 1; `1.4.0`; exits 0, and the body follows `standards:dependency-upgrade` |
| 2 | One pin | in `src/tests/unit/cli-setup-cf-run.test.ts`, title 'a made site pins the cf version the engine runs' (Revert proof) | no file | 1, and it passes |
| 3 | Environment | titles 'runs cf with the profile and the keyring switch and no token' (Revert proof), 'runs cf with the supplied token and no profile' (Revert proof), 'turns cf telemetry off', 'passes the chosen account by CLOUDFLARE_ACCOUNT_ID' | no file | 1 each, and all pass |
| 4 | Withheld | in `src/tests/unit/cli-child.test.ts`, title 'gives a child none of the names that aim cf at another host or account' (Revert proof); `grep -c "CLOUDFLARE_AUTH" src/lib/cli/site/child.ts packages/cairn-cms-dev/src/media-seed/child.ts`; `npx vitest run src/tests/unit/media-seed-env.test.ts` | 0; 0 each; exits 0 | 1; 2 each; exits 0, with the seven names of research 5 in both lists |
| 5 | Child options | in `src/tests/unit/cli-child.test.ts`, titles 'an abort ends the child', 'hands each chunk of output to onOutput as it arrives' | 0 each | 1 each, and both pass |
| 6 | Errors | in `src/tests/unit/cli-setup-cf-run.test.ts`, titles 'a non-zero exit throws setup.provider-refused with the scrubbed message', 'a network failure throws setup.provider-unreachable', 'passes every line of output through the scrubber it is handed' (Revert proof), 'parses JSON output and refuses a shape it does not expect' | no file | 1 each, and all pass |
| 7 | Binary | title "starts the engine's own cf with this Node, never one on PATH" (Revert proof); `grep -c "import.meta.resolve('cf/package.json')" src/lib/cli/setup/cloudflare/run.ts` | no file | 1, and it passes; 1 |
| 8 | Stand-in | `ls src/tests/unit/_fake-cf.mjs`; it reads scenarios and logs each call as research 5 says | no file | exists, and the tests above run `cf` through it |
| 9 | Copies, Checks, Credential, Pages, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 160 minutes.
```

### One HTTP client and one scrubber

Name: live-transport
Tier: show
Files: `src/lib/cli/setup/scrub.ts`, `src/lib/cli/setup/http.ts`, `src/tests/**`
Exempt: `src/tests/**`
Parent: live-records
Launch: Opus at medium

Minutes: 60, time clause 120. Risk class `ordinary` by the map; credential task. Research 5, "Transport", and the
record on one client and one scrubber. Every GitHub call and the address lookup go through this client, and every
line a person or a log sees goes through this scrubber. It also writes the GitHub stand-in.

```text
Load `cairn-pass`. Build task live-transport of docs/internal/plans/2026-12-25-setup-live-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Scrub | in `src/tests/unit/cli-setup-scrub.test.ts`, titles 'removes a secret, its base64, base64url, and URL-encoded forms' (Revert proof), 'removes any run of eight or more characters of a secret' (Revert proof), 'leaves text that holds no secret unchanged' | no file | 1 each, and all pass |
| 2 | One origin | in `src/tests/unit/cli-setup-http.test.ts`, titles 'refuses a request to any origin but its own' (Revert proof), 'returns a redirect as a status and never follows it' (Revert proof), "stops a request after 15 seconds or on the run's signal with setup.provider-unreachable", 'a network error is setup.provider-unreachable' | no file | 1 each, and all pass |
| 3 | Bodies | titles 'parses a JSON body and returns it with the status', 'an error passes through the scrubber before it is thrown' (Revert proof) | no file | 1 each, and both pass |
| 4 | Stand-in | `ls src/tests/unit/_fake-github.ts`; a loopback server that takes a test's routes and records each request | no file | exists, and the client's tests use it |
| 5 | Checks, Credential, Pages, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 120 minutes.
```

### The run file, the key file, and the names

Name: live-state
Tier: show
Files: `src/lib/cli/setup/run-file.ts`, `src/lib/cli/setup/key-file.ts`, `src/lib/cli/setup/names.ts`, `src/lib/cli/setup/old-records.ts`, `src/lib/cli/setup/commit.ts`, `src/tests/**`
Exempt: `src/tests/**`
Parent: live-records
Launch: Opus at medium

Minutes: 75, time clause 150. Risk class `ordinary` by the map; credential task. Research 5 gives the run file's
schema, the key file's seven rules, and the names. This is the one place the app's key touches the disk, and the
commit step learns to refuse a key file git would take. It finishes #463 and half of #408.

```text
Load `cairn-pass`. Build task live-state of docs/internal/plans/2026-12-25-setup-live-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Run file | in `src/tests/unit/cli-setup-run-file.test.ts`, titles 'saves what a run learns and reads it back', 'refuses a key its schema does not name' (Revert proof), 'a damaged file is setup.state-unreadable', 'writes through a temporary file and a rename' | no file | 1 each, and all pass |
| 2 | Key file | in `src/tests/unit/cli-setup-key-file.test.ts`, titles 'makes .cairn private and narrows a looser one before it writes', 'writes .cairn/.gitignore before the key', 'creates the key file once, at mode 0600, and refuses a file or link already there with setup.key-file-refused' (Revert proof), 'a read refuses a link, another owner, and a wider mode' (Revert proof), 'deletes the key file', 'on Windows the mode checks are skipped' | no file | 1 each, and all pass |
| 3 | Commit guard | in `src/tests/unit/cli-setup.test.ts`, titles 'the commit stops with setup.key-file-refused when git does not ignore the key file' (Revert proof), 'the commit never holds the key file' | 0 each | 1 each, and the whole file passes |
| 4 | Names | in `src/tests/unit/cli-setup-names.test.ts`, titles 'derives the slug and every name from the site name', 'a site named cairn-x gets the app cairn-x, not cairn-cairn-x' (Revert proof), 'cuts the app name to 34 characters and the slug to 40' | no file | 1 each, and all pass |
| 5 | Old records | in `src/tests/unit/cli-setup-old-records.test.ts`, titles 'finds wizard records in CAIRN_STATE_DIR, then ~/.config/cairn/sites, then the platform folder', 'deletes each record and leaves tripwire.env' (Revert proof) | no file | 1 each, and both pass |
| 6 | Checks, Credential, Pages, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

### Sign in to Cloudflare through `cf`

Name: live-cf-session
Tier: show
Files: `src/lib/cli/setup/cloudflare/session.ts`, `src/tests/**`
Exempt: `src/tests/**`
Parent: live-cf-run
Hold: live-transport
Launch: Opus at medium

Minutes: 75, time clause 150. Risk class `ordinary` by the map; credential task. Research 6 has the sign-in, the
ten scopes, the check for the API-token switch, and the supplied token (#422). The link and the code are read
from `cf`'s output by a pattern written from its 1.4.0 source, since the trial recorded what happened and not the
text.

```text
Load `cairn-pass`. Build task live-cf-session of docs/internal/plans/2026-12-25-setup-live-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Sign-in | in `src/tests/unit/cli-setup-cf-session.test.ts`, titles 'reads the link and the code from cf and ignores every other line', 'runs cf auth create over the cairn-setup profile with the ten scopes and no browser' (Revert proof), 'an expired code resolves as expired', 'any other exit is setup.sign-in-failed with the scrubbed message' | no file | 1 each, and all pass |
| 2 | Switch | titles 'a session without account_api_tokens:create cannot create tokens' (Revert proof), 'no session reads as none' | no file | 1 each, and both pass |
| 3 | No keychain | title 'a message that names the keyring is setup.no-keyring, and cf is never run again without the keyring switch' (Revert proof) | no file | 1, and it passes |
| 4 | Supplied token | titles 'checks a supplied token before anything is created', 'a token that is invalid or cannot read zones or create tokens is setup.token-rejected' (Revert proof) | no file | 1 each, and both pass |
| 5 | Sign-out | title 'signs out by deleting the cairn-setup profile, and does nothing under a supplied token' | no file | 1, and it passes |
| 6 | Pattern | the body names the file under `node_modules/cf` at 1.4.0 that each pattern was written from, and quotes the lines | none | in the body |
| 7 | Checks, Credential, Pages, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

### Find the domain and create the database, bucket, and email

Name: live-cf-resources
Tier: show
Files: `src/lib/cli/setup/cloudflare/resources.ts`, `src/tests/**`
Exempt: `src/tests/**`
Parent: live-cf-run
Launch: Opus at medium

Minutes: 75, time clause 150. Risk class `ordinary` by the map; credential task. Research 6 has each call, and
research 5, "Names", the rule that replaces the suffix: a taken name stops setup before Review, and afterwards a
resource of the planned name is the run's own. That rule also finishes #395.

```text
Load `cairn-pass`. Build task live-cf-resources of docs/internal/plans/2026-12-25-setup-live-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Domains | in `src/tests/unit/cli-setup-cf-resources.test.ts`, titles "lists the chosen account's active domains", 'no active domain is setup.no-domain' (Revert proof) | no file | 1 each, and both pass |
| 2 | Address | titles 'takes the domain or a name under it and refuses any other host', 'an address with an A, AAAA, or CNAME record is setup.address-in-use' (Revert proof) | no file | 1 each, and both pass |
| 3 | Names | title 'a Worker, database, or bucket of the planned name is setup.name-taken and names which' (Revert proof) | no file | 1, and it passes |
| 4 | Create once | titles 'creates the database and returns its id', 'creates the bucket', 'turns email on for the address', 'each done finds a resource of the planned name, so a second run creates nothing' (Revert proof) | no file | 1 each, and all pass |
| 5 | Shapes | the body lists each `cf` list call whose reply the test wrote from `cf`'s source, with the file it read | none | in the body |
| 6 | Checks, Credential, Pages, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

### Build, migrate, and deploy from the owner's computer

Name: live-cf-deploy
Tier: show
Files: `src/lib/cli/setup/cloudflare/deploy.ts`, `src/lib/scaffold/cloudflare.ts`, `src/tests/**`
Exempt: `src/tests/**`
Parent: live-cf-run
Hold: live-state
Launch: Opus at medium

Minutes: 70, time clause 140. Risk class `ordinary` by the map; credential task. Research 6 has the three calls
and the `domains` line the generated config gains. The deploy hands `cf` the key file as its secrets file, which
is what #808 needs. The showcase's config doesn't change, since its origin is local.

```text
Load `cairn-pass`. Build task live-cf-deploy of docs/internal/plans/2026-12-25-setup-live-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Domain | in `src/tests/unit/scaffold-cloudflare.test.ts`, titles "names the site's own domain under domains when the origin is that domain" (Revert proof), 'writes no domains for a workers.dev or local origin'; `grep -c 'domains' src/lib/scaffold/cloudflare.ts` | 0 each; 0 | 1 each, and the whole file passes; 1 or more |
| 2 | Showcase | `npx vitest run src/tests/unit/scaffold-showcase-equal.test.ts` | exits 0 | exits 0, with the showcase's config unchanged |
| 3 | Build and migrate | in `src/tests/unit/cli-setup-cf-deploy.test.ts`, titles 'builds with cf build in the site folder', "applies the engine's migrations to the remote database by id", 'migrate is done when cf reports nothing to apply' | no file | 1 each, and all pass |
| 4 | Deploy | titles 'deploys the built site with the key file as its secrets file' (Revert proof), 'deploy is done when the Worker exists and the run file records the first deploy', 'the key never reaches an argument, the output, or an error' (Revert proof) | no file | 1 each, and all pass |
| 5 | Copies, Checks, Credential, Pages, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 140 minutes.
```

### Create and delete the deploy token

Name: live-cf-token
Tier: show
Files: `src/lib/cli/setup/cloudflare/token.ts`, `src/tests/**`
Exempt: `src/tests/**`
Parent: live-cf-run
Hold: live-transport
Launch: Opus at medium

Minutes: 50, time clause 100. Risk class `ordinary` by the map; credential task. Research 3, C5, has the measured
policy: Workers Scripts Write and D1 Write on the one account, with no expiry. Cloudflare shows the value once, so
this module hands it to the scrubber before it returns it. A member without the token role is met here against
the stand-in only.

```text
Load `cairn-pass`. Build task live-cf-token of docs/internal/plans/2026-12-25-setup-live-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Create | in `src/tests/unit/cli-setup-cf-token.test.ts`, titles 'creates a token with Workers Scripts Write and D1 Write on the one account and no expiry' (Revert proof), 'registers the value with the scrubber before it returns' (Revert proof) | no file | 1 each, and both pass |
| 2 | Delete | titles 'deletes a token by its recorded id', 'deletes every token of the name it finds' | no file | 1 each, and both pass |
| 3 | Role | title 'a refusal for lack of role is setup.token-role-missing' (Revert proof) | no file | 1, and it passes |
| 4 | Policy | the two permission-group ids in `src/lib/cli/setup/cloudflare/token.ts` against research 3, C5 | no file | equal, and the body quotes both |
| 5 | Checks, Credential, Pages, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 100 minutes.
```

### Wait until the address answers over HTTPS

Name: live-https
Tier: show
Files: `src/lib/cli/setup/https-wait.ts`, `src/tests/**`
Exempt: `src/tests/**`
Parent: live-transport
Launch: Opus at medium

Minutes: 55, time clause 110. Risk class `ordinary` by the map; credential task, since the wait decides when the
sign-in link is made. Research 6, "The HTTPS wait", replaces the design #470 proposed: a lookup over HTTPS can't
be poisoned by the computer's cached "no such name". The test serves TLS on loopback with a certificate authority
that only the test passes in.

```text
Load `cairn-pass`. Build task live-https of docs/internal/plans/2026-12-25-setup-live-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Lookup | in `src/tests/unit/cli-setup-https-wait.test.ts`, titles 'looks the host up over HTTPS for A and AAAA records', 'answers when an address returns any HTTP reply over TLS with the host as server name' (Revert proof), 'a certificate for another name does not count as an answer' (Revert proof) | no file | 1 each, and all pass |
| 2 | Wait | titles 'tries every 5 seconds and stops after 15 minutes with setup.https-timeout' (Revert proof), 'an abort ends the wait' | no file | 1 each, and both pass on a clock the test hands in |
| 3 | Fallback | title 'uses the system resolver and reports it when the lookup service cannot be reached' | no file | 1, and it passes |
| 4 | One client | `grep -c "fetch(" src/lib/cli/setup/https-wait.ts` | no file | 0: the lookup goes through `http.ts` and the dial through `node:https` |
| 5 | Checks, Credential, Pages, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 110 minutes.
```

### The local page, and the GitHub App from a manifest

Name: live-gh-app
Tier: show
Files: `src/lib/cli/setup/github/pages.ts`, `src/lib/cli/setup/github/server.ts`, `src/lib/cli/setup/github/app.ts`, `src/tests/**`
Exempt: `src/tests/**`
Parent: live-transport
Hold: live-state
Launch: Opus at medium

Minutes: 85, time clause 170. Risk class `ordinary` by the map; credential task. Research 7 has the manifest and
the conversion, and research 8, "The local page", every word. The server listens on loopback at a port the system
picks, trusts nothing a redirect carries but a `state` it made, and never puts a secret in a page or an address.
The app's ids reach the run file before the key reaches the key file.

```text
Load `cairn-pass`. Build task live-gh-app of docs/internal/plans/2026-12-25-setup-live-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Server | in `src/tests/unit/cli-setup-gh-app.test.ts`, titles 'listens on 127.0.0.1 at a port the system picks', 'a redirect whose state does not match gets a 400 page and changes nothing' (Revert proof), 'closes after 15 minutes without the redirect with setup.approval-timed-out', 'no page or address holds a secret' (Revert proof) | no file | 1 each, and all pass |
| 2 | Pages | titles 'the first page links to a new private repository of the slug and posts the manifest', 'escapes every value it shows' (Revert proof), 'a page loads no script and no outside resource' | no file | 1 each, and all pass |
| 3 | Manifest | titles 'asks for contents, workflows, and secrets write, actions and metadata read, and no events', 'has setup_url and no callback_urls or request_oauth_on_install' (Revert proof) | no file | 1 each, and both pass |
| 4 | Conversion | titles 'records the ids before it writes the key file', 'drops the client secret and the webhook secret' (Revert proof), 'uses the slug GitHub returns when the owner renamed the app', "the first commit's author is the owner's noreply address" | no file | 1 each, and all pass |
| 5 | Key lost | title 'ids with no key file is setup.app-key-lost: the app moves to leftBehind and its ids are cleared' (Revert proof) | no file | 1, and it passes |
| 6 | Checks, Credential, Pages, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 170 minutes.
```

### Check the install, and repair one that is too wide

Name: live-gh-install
Tier: show
Files: `src/lib/cli/setup/github/**`, `src/tests/**`
Exempt: `src/tests/**`
Parent: live-gh-app
Launch: Opus at medium

Minutes: 75, time clause 150. Risk class `ordinary` by the map; credential task. Research 7. Only the app's own
JWT says what was installed, signed with `appJwt` from `src/lib/github/`, which this task imports and doesn't
change. An install on all repositories, on several, or on one with files is deleted, and the local page offers
the install again with the repository selected. That is your ruling on the repository, and it finishes #473.

```text
Load `cairn-pass`. Build task live-gh-install of docs/internal/plans/2026-12-25-setup-live-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Check | in `src/tests/unit/cli-setup-gh-install.test.ts`, titles "lists installations with the app's JWT and never trusts the redirect's id" (Revert proof), 'accepts one install, on selected repositories, holding one empty repository of the owner', 'takes a repository of another name and says which' | no file | 1 each, and all pass |
| 2 | Repair | titles 'deletes an install on all repositories and offers the page with the repository selected' (Revert proof), 'deletes an install on a repository with files' (Revert proof), 'deletes an install on more than one repository', 'sends the owner to the new-repository page when the repository does not exist', 'stops after three repairs with setup.install-refused' | no file | 1 each, and all pass |
| 3 | Token | titles 'takes a token for the one repository by repository_ids' (Revert proof), 'registers each token with the scrubber', 'takes another token after 50 minutes' | no file | 1 each, and all pass |
| 4 | Skipped | title 'an install never finished is setup.approval-timed-out, and a second run waits again' | no file | 1, and it passes |
| 5 | Untouched | `git diff --name-only <base>...HEAD -- src/lib/github src/lib/auth \| wc -l` | 0 | 0 |
| 6 | Checks, Credential, Pages, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

### Store the deploy token as a repository secret

Name: live-gh-secret
Tier: show
Files: `src/lib/cli/setup/github/secret.ts`, `package.json`, `package-lock.json`, `examples/showcase/package-lock.json`, `src/tests/**`
Exempt: `src/tests/**`, `package-lock.json`, `examples/showcase/package-lock.json`
Parent: live-gh-install
Hold: live-cf-run
Launch: Opus at medium

Minutes: 50, time clause 100. Risk class `ordinary` by the map; credential task. GitHub takes a secret only as a
sealed box, and its docs name `libsodium-wrappers` for Node (research 15). Research 7 compares the packages. The
round adds this one dependency, at 0.9.0 exactly, loaded only inside the one function that seals.

```text
Load `cairn-pass`. Build task live-gh-secret of docs/internal/plans/2026-12-25-setup-live-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Dependency | `grep -c '"libsodium-wrappers": "0.9.0"' package.json`; `node -p "require('./package.json').dependencies['libsodium-wrappers']"`; `npm run check:package` | 0; `undefined`; exits 0 | 1; `0.9.0`; exits 0 |
| 2 | Sealed | in `src/tests/unit/cli-setup-gh-secret.test.ts`, titles "seals the value so only the repository's key opens it" (Revert proof), 'stores the secret under CLOUDFLARE_API_TOKEN with the key id', 'the value never reaches a request path, an error, or the log' (Revert proof) | no file | 1 each, and all pass |
| 3 | Loaded late | `grep -c "await import('libsodium-wrappers')" src/lib/cli/setup/github/secret.ts`; `git grep -l 'libsodium' -- src/lib \| wc -l` | no file; 0 | 1; 1 |
| 4 | Copies, Checks, Credential, Pages, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 100 minutes.
```

### Push with isolated git, and watch the first workflow run

Name: live-gh-push
Tier: show
Files: `src/lib/cli/setup/github/push.ts`, `src/lib/cli/site/child.ts`, `src/tests/**`
Exempt: `src/tests/**`
Parent: live-gh-install
Hold: live-cf-run
Launch: Opus at medium

Minutes: 65, time clause 130. Risk class `ordinary` by the map; credential task. Research 7. The push runs with
the user's and the system's git config off, and hands git the token through `GIT_CONFIG_COUNT`, `KEY`, and
`VALUE`, so it reaches no argument, no remote address, and no file (#397). Every child also stops inheriting
`GIT_` names from the shell. A failed first workflow run is reported and doesn't stop setup.

```text
Load `cairn-pass`. Build task live-gh-push of docs/internal/plans/2026-12-25-setup-live-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Isolated | in `src/tests/unit/cli-setup-gh-push.test.ts`, titles 'pushes with the global and system git config off and the prompt off' (Revert proof), 'hands git the token by GIT_CONFIG_VALUE_0 and never in an argument or the remote address' (Revert proof), 'writes no credential to .git/config and sets origin to the plain address' (Revert proof) | no file | 1 each, and all pass |
| 2 | Shell | in `src/tests/unit/cli-child.test.ts`, title 'gives a child no inherited GIT_ variable' (Revert proof); `grep -c 'GIT_' src/lib/cli/site/child.ts`; `npx vitest run src/tests/unit/cli-setup.test.ts` | 0; 0; exits 0 | 1; 1 or more; exits 0, so the commit step still sets its own author |
| 3 | Workflow | in `src/tests/unit/cli-setup-gh-push.test.ts`, titles 'waits for the run of the pushed commit, every 10 seconds for 10 minutes', 'a failed run adds workflow-failed with its link and does not throw', 'a run still going adds workflow-slow' | no file | 1 each, and all pass |
| 4 | Scrub | title 'git output passes through the scrubber' (Revert proof) | no file | 1, and it passes |
| 5 | Checks, Credential, Pages, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 130 minutes.
```

### Write the owner's first sign-in, and send the first mail

Name: live-seed
Tier: show
Files: `src/lib/cli/setup/cloudflare/seed.ts`, `src/tests/**`
Exempt: `src/tests/**`
Parent: live-cf-run
Hold: live-transport
Launch: Opus at medium

Minutes: 60, time clause 120. Risk class `ordinary` by the map; credential task. Research 6, "The owner's
sign-in" and "The first mail". Setup writes the owner and one sign-in row with the engine's own token functions,
which it imports and doesn't change. The row holds only the token's digest, and the link works once, for 10
minutes. The mail is a courtesy: one still refused is reported and never fails setup.

```text
Load `cairn-pass`. Build task live-seed of docs/internal/plans/2026-12-25-setup-live-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Statements | in `src/tests/unit/cli-setup-seed.test.ts`, titles "writes the owner with INSERT OR IGNORE and a sign-in row that holds only the token's digest" (Revert proof), 'passes every value as a parameter, never inside the SQL' (Revert proof), 'the link is the confirm address with the token, and the token is registered with the scrubber' | no file | 1 each, and all pass |
| 2 | Real schema | in `src/tests/integration/setup-owner-seed.test.ts`, titles "the statements run on the engine's migrated database", 'the auth store confirms the token once, within 10 minutes' (Revert proof) | no file | 1 each, and both pass |
| 3 | First mail | in `src/tests/unit/cli-setup-seed.test.ts`, titles 'retries a refusal of code 10202, 10203, or 10204 every 10 seconds for 3 minutes', 'a mail still refused adds mail-refused and does not throw' (Revert proof) | no file | 1 each, and both pass |
| 4 | Untouched | `git diff --name-only <base>...HEAD -- src/lib/auth migrations \| wc -l` | 0 | 0 |
| 5 | Checks, Credential, Pages, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 120 minutes.
```

### The account steps, under one loop

Name: live-steps-accounts
Tier: show
Files: `src/lib/cli/setup/step.ts`, `src/lib/cli/setup/run.ts`, `src/lib/cli/setup/steps-accounts.ts`, `src/tests/**`
Exempt: `src/tests/**`
Parent: live-gh-install
Hold: live-cf-resources
Launch: Opus at medium

Minutes: 80, time clause 160. Risk class `ordinary` by the map; credential task. Research 5, "The step table".
The loop in `run.ts` moves to `step.ts` as `runSteps`, and `runSetup` keeps its contract by calling it, so the
five local steps and their tests don't change. The first five live steps join it, and setup's inputs are saved
once the install check has given the app, the installation, and the database id.

```text
Load `cairn-pass`. Build task live-steps-accounts of docs/internal/plans/2026-12-25-setup-live-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | One loop | `npx vitest run src/tests/unit/cli-setup.test.ts`; `git diff <base>...HEAD -- src/tests/unit/cli-setup.test.ts \| grep -c '^-[^-]'`; `grep -c 'runSteps' src/lib/cli/setup/run.ts src/lib/cli/setup/step.ts` | exits 0; 0; 0 each | exits 0; 0; 1 or more each |
| 2 | Steps | in `src/tests/unit/cli-setup-steps-accounts.test.ts`, titles 'the account steps are database, bucket, email, app, and app-install', 'runs only the account steps whose done reads false' (Revert proof), 'stops between account steps on an abort' | no file | 1 each, and all pass |
| 3 | Inputs | titles "saves setup's inputs once, after the install check, with the app, the installation, and the database id" (Revert proof), "the first commit is by the app owner's noreply address" | no file | 1 each, and both pass |
| 4 | Events | title 'reports the local link and the deadline while it waits for an approval' | no file | 1, and it passes |
| 5 | Copies, Checks, Credential, Pages, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 160 minutes.
```

### The deploy steps, to a live site and a sign-in

Name: live-steps-deploy
Tier: show
Files: `src/lib/cli/setup/steps-deploy.ts`, `src/tests/**`
Exempt: `src/tests/**`
Parent: live-steps-accounts
Hold: live-cf-deploy, live-cf-token, live-https, live-gh-secret, live-gh-push, live-seed, live-cf-session
Launch: Opus at medium

Minutes: 85, time clause 170. Risk class `ordinary` by the map; credential task. Research 5, "The step table":
nine steps, each a `done` read and a `run` over the modules that have merged. The first deploy runs from the
owner's computer before the push, so the site is live even when GitHub's run fails. The deploy token is created
and stored within one step, so its value never rests anywhere between the two.

```text
Load `cairn-pass`. Build task live-steps-deploy of docs/internal/plans/2026-12-25-setup-live-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Steps | in `src/tests/unit/cli-setup-steps-deploy.test.ts`, titles 'the deploy steps are build, migrate, deploy, https, deploy-token, push, workflow, owner, and cleanup', 'the first deploy runs before the push' (Revert proof) | no file | 1 each, and both pass |
| 2 | Deploy token | titles 'deletes a token it recorded and never stored, then creates one' (Revert proof), 'records the token id before it stores the secret' (Revert proof), 'the value is created and stored in one step and written nowhere' (Revert proof) | no file | 1 each, and all pass |
| 3 | Workflow | title 'a failed first workflow run is reported and the steps go on' | no file | 1, and it passes |
| 4 | Sign-in | titles 'writes the sign-in only after the address answers', 'a second run writes a new sign-in when the old one expired' | no file | 1 each, and both pass |
| 5 | Cleanup | titles 'deletes the key file and signs out' (Revert proof), 'a failed sign-out adds sign-out-failed, and a key file that cannot be deleted adds key-file-kept' | no file | 1 each, and both pass |
| 6 | Rerun | title 'a second run of finished steps calls no provider to change anything' (Revert proof) | no file | 1, and it passes, read from the stand-ins' logs |
| 7 | Checks, Credential, Pages, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 170 minutes.
```

### The sign-in, account, and domain screens

Name: live-screens-accounts
Tier: show
Files: `src/lib/cli/term/**`, `scripts/lab/**`, `src/tests/**`
Exempt: `src/tests/**`, `scripts/lab/**`
Parent: none
Launch: Opus at medium

Minutes: 85, time clause 170. Risk class `ordinary`. Research 8 has each screen's words. Two new screens ask for the
Cloudflare sign-in and for the account and domain. The account, the domain, and the address are one sequence on
`runSequence`, so Esc goes back within the Accounts stage and never out of it. Review gains the Deploy token row and
an editable sign-in email, and Welcome gains the notice about old records (#408) and the three GitHub pages. The
domain list starts on its first row (#462). A screen takes functions, so none of this reaches a provider.

```text
Load `cairn-pass`. Build task live-screens-accounts of docs/internal/plans/2026-12-25-setup-live-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Sign-in | in `src/tests/unit/cli-term-sign-in.test.ts`, titles 'shows the link, the code, and the time left', 'an expired code offers a new one on Enter' (Revert proof), 'a sign-in without the API tokens switch says so and signs in again on Enter' (Revert proof), 'Ctrl+C stops and restores the terminal' | no file | 1 each, and all pass |
| 2 | Choose | in `src/tests/unit/cli-term-choose.test.ts`, titles 'asks which account only when there are several', 'the domain list starts on its first row', 'takes the domain itself as the default address', 'an address in use shows the reason and asks again' (Revert proof) | no file | 1 each, and all pass |
| 3 | Review | in `src/tests/unit/cli-term-review.test.ts`, titles 'shows the Deploy token row and what the token reaches', 'Enter on Sign-in email edits it, and an address without @ and a dot is refused' (Revert proof), 'no other account row can be changed' | from `term-review`; 0 each | 1 each, and the whole file passes |
| 4 | Welcome | in `src/tests/unit/cli-term-welcome.test.ts`, title 'shows the old-records notice only when it is handed one' (Revert proof); `grep -c 'Approve three GitHub pages' src/lib/cli/term/welcome.ts` | 0; 0 | 1, and the whole file passes; 1 |
| 5 | No program | `grep -cE "child_process\|from '../setup" src/lib/cli/term/sign-in.ts src/lib/cli/term/choose.ts` | no file | 0 each |
| 6 | Shot `sign-in` | words 'SIGN IN TO CLOUDFLARE' | no such screen | holds |
| 7 | Shot `domain` | words 'CHOOSE A DOMAIN' | no such screen | holds |
| 8 | Back | in `src/tests/unit/cli-term-choose.test.ts`, titles 'Escape on the address goes back to the domain and keeps it', 'Escape on the first choice after sign-in does nothing', 'an account that was not asked is skipped on the way back' (Revert proof) | no file | 1 each, and all pass |
| 9 | Checks, Pages, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 170 minutes.
```

### The waiting rows, and the finished, stopped, and resumed screens

Name: live-screens-finish
Tier: show
Files: `src/lib/cli/term/**`, `scripts/lab/**`, `src/tests/**`
Exempt: `src/tests/**`, `scripts/lab/**`
Parent: live-screens-accounts
Launch: Opus at medium

Minutes: 80, time clause 160. Risk class `ordinary`. Research 8. A Progress row that waits on an approval shows
its link, and a countdown in its last five minutes (#468). The finished screen shows the address, the sign-in
link, and what setup left in place (#461). A stopped run lists what is left (#405), and a second run opens on a
screen that says where it continues.

```text
Load `cairn-pass`. Build task live-screens-finish of docs/internal/plans/2026-12-25-setup-live-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Waiting | in `src/tests/unit/cli-term-progress.test.ts`, titles 'a waiting row shows its link', 'shows the time left in the last five minutes of an approval' (Revert proof), 'shows no countdown before that' | 0 each | 1 each, and the whole file passes |
| 2 | Finished | in `src/tests/unit/cli-term-finished.test.ts`, titles 'shows the address, the sign-in link, and what setup left in place', 'shows Needs attention only when something needs it' (Revert proof), 'prints every line, even past the window' | no file | 1 each, and all pass |
| 3 | Stopped | in `src/tests/unit/cli-term-progress.test.ts`, title 'a stopped run lists every line it is handed under the stop line' (Revert proof) | 0 | 1, and it passes |
| 4 | Resumed | in `src/tests/unit/cli-term-resume.test.ts`, titles 'says how many of the 12 steps finished and which row is next', 'Enter continues and Ctrl+C stops' | no file | 1 each, and both pass |
| 5 | Labels | the Progress sample of `scripts/lab/term-screens.mjs` against the twelve labels of research 5 | eight old labels | equal, in order, and the body lists them |
| 6 | Shot `finished` | words 'YOUR SITE IS LIVE' | no such screen | holds |
| 7 | Shot `resume` | words 'CONTINUE SETTING UP' | no such screen | holds |
| 8 | Checks, Pages, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 160 minutes.
```

### One table for every failure, and what a run leaves in place

Name: live-failures
Tier: show
Files: `src/lib/cli/setup/failures.ts`, `src/lib/cli/setup/left.ts`, `src/tests/**`
Exempt: `src/tests/**`
Parent: live-state
Launch: Opus at medium

Minutes: 50, time clause 100. Risk class `ordinary`. Research 8, "The failures table" and "Finished, stopped, and
resumed". Every failure reads as four parts: what happened, what setup did, what is left in place, and what to
do. One table holds the second part for each condition (#400), and one function turns the run file into the third
(#405), so no step writes its own sentence.

```text
Load `cairn-pass`. Build task live-failures of docs/internal/plans/2026-12-25-setup-live-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | One table | in `src/tests/unit/cli-setup-failures.test.ts`, titles 'every setup condition has a did sentence' (Revert proof), 'a run that left something in place never says it created nothing' (Revert proof), 'a failure is the title, what setup did, what is left, and the remediation', 'an error that is no setup condition still gets four parts' | no file | 1 each, and all pass |
| 2 | Left in place | titles 'lists the database, bucket, email, Worker, app, install, and deploy token the run file names, each with how to remove it', 'names the key file while it exists and the sign-in while it lasts' (Revert proof), 'lists nothing for a run that created nothing' | no file | 1 each, and all pass |
| 3 | Words | each did sentence and each removal line against research 8 | none | equal, word for word, and the body says so |
| 4 | No sentence elsewhere | `git grep -c 'Setup stopped at this step' -- src/lib \| wc -l` | 0 | 1 |
| 5 | Checks, Pages, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 100 minutes.
```

### The whole flow, from Welcome to the finished screen

Name: live-flow
Tier: show
Files: `src/lib/cli/setup/flow.ts`, `src/lib/cli/setup/index.ts`, `src/tests/**`
Exempt: `src/tests/**`
Parent: live-steps-deploy
Hold: live-screens-finish, live-failures
Launch: Opus at medium

Minutes: 85, time clause 170. Risk class `ordinary` by the map; credential task. Research 10, "live-flow". One
function joins the screens to the steps. Its test runs the whole flow against both stand-ins on the fake
terminal, and it stops the run at each of the twelve rows and continues it. Until the live run, this test is the
round's proof that a stopped run creates nothing twice and that no secret leaves memory.

```text
Load `cairn-pass`. Build task live-flow of docs/internal/plans/2026-12-25-setup-live-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Whole run | in `src/tests/unit/cli-setup-flow.test.ts`, titles 'a run against both stand-ins ends on the finished screen with exit 0', 'shows Welcome, the questions, the sign-in, the domain, Review, then Progress', 'creates nothing and opens no GitHub page before Review is accepted' (Revert proof) | no file | 1 each, and all pass |
| 2 | Stop and continue | titles 'stopped with Ctrl+C at each of the twelve rows, a second run finishes and creates nothing twice' (Revert proof), 'a second run shows the resumed screen and asks no question again', 'the sign-in screen shows again only when the session is gone' | no file | 1 each, and all pass |
| 3 | Failures | titles 'a failed step shows the four parts and exits 1', 'no domain ends with nothing created', 'a taken name stops before Review' | no file | 1 each, and all pass |
| 4 | Secrets | title 'no secret reaches the screen, an event, an error, the run file, or git in a whole run' (Revert proof) | no file | 1, and it passes |
| 5 | Endpoints | title 'the endpoints come from an argument, and no environment variable or flag changes them' (Revert proof) | no file | 1, and it passes |
| 6 | Supplied token | title 'a supplied token skips the sign-in screen and is never stored' | no file | 1, and it passes |
| 7 | Copies, Checks, Credential, Pages, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 170 minutes.
```

### The `cairn new` command, hidden from help

Name: live-command
Tier: show
Files: `src/lib/cli/commands/new.ts`, `src/lib/cli/frame.ts`, `src/lib/cli/command.ts`, `src/lib/cli/bin.ts`, `knip.jsonc`, `src/tests/**`
Exempt: `src/tests/**`
Parent: live-flow
Launch: Opus at medium

Minutes: 50, time clause 100. Risk class `ordinary`. Research 10, "live-command". `cairn new` runs the flow in a
real terminal and refuses anywhere else, over SSH included, since the approvals need a browser on the same
computer. The command works but isn't listed in `cairn --help` until `live-unhide`, so nobody meets it before the
live run has passed.

```text
Load `cairn-pass`. Build task live-command of docs/internal/plans/2026-12-25-setup-live-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Command | in `src/tests/unit/cli-new.test.ts`, titles 'new runs the live flow with the terminal streams and returns its exit code', 'refuses with no terminal: one sentence on stderr, exit 1, and no screen' (Revert proof), 'refuses over SSH when SSH_CONNECTION or SSH_TTY is set' (Revert proof), 'takes no option and no positional' | no file | 1 each, and all pass |
| 2 | Hidden | `npm run package && node dist/cli/bin.js --help \| grep -ciE '^ +new '`; `node dist/cli/bin.js new --help; echo $?`; `git diff --name-only <base>...HEAD -- src/tests/fixtures/cli-help \| wc -l` | 0; `cairn: unknown command 'new'`, then 2; 0 | 0; the command's help, then 0; 0 |
| 3 | Wiring | `grep -c "commands/new.js" src/lib/cli/frame.ts`; `npx vitest run src/tests/unit/cli-frame.test.ts src/tests/unit/cli-dist-spawn.test.ts` | 0; exits 0 | 1; exits 0 |
| 4 | Knip | `grep -c 'setup/\*\*' knip.jsonc` | 1, from `live-records` | 0, and the body says whether any other entry it added stays |
| 5 | Copies, Checks, Pages, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 100 minutes.
```

### Capture every screen and page, and grade them

Name: live-shots
Tier: show
Files: `scripts/lab/**`, `src/lib/cli/term/**`, `src/lib/cli/setup/github/pages.ts`, `src/tests/**`
Exempt: `src/tests/**`, `scripts/lab/**`
Parent: live-command
Launch: Opus at medium

Minutes: 75, time clause 150. Risk class `ordinary`. Research 10, "live-shots". It adds each new screen and state
to the capture matrix of `scripts/lab/term-shots.mjs`, captures the four local pages at two widths, and has
fresh graders on Opus read every capture against research 8 and the mocks of research 8, "The page". It gets one fix round,
and each structural finding ends in a commit or a reason.

```text
Load `cairn-pass`. Build task live-shots of docs/internal/plans/2026-12-25-setup-live-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Matrix | `node scripts/lab/term-shots.mjs --list \| wc -l`; the list gains sign-in waiting, expired, and switch off; account; domain; address in use; Review with the token row; Progress waiting with a link and with a countdown; finished; finished with Needs attention; stopped with what is left; resumed | the count at `<base>` | that count plus each state named, in each theme the matrix holds |
| 2 | Captures | after `npm run package`, `node scripts/lab/term-shots.mjs $S/shots`; `ls $S/shots/*.png \| wc -l` | none | exits 0; equals row 1's count |
| 3 | Local pages | `ls $S/pages/*.png \| wc -l`: the start page, installed, all repositories, and wrong state, at 390 and 1440 wide, taken with the repo's Playwright from a sample server in `scripts/lab/` | none | 8 |
| 4 | Findings | `$S/findings.txt`, from fresh graders on Opus that read each capture with its own eyes; lines `STRUCTURAL \| <capture> \| <what>`, `COSMETIC \| …`, `EXEMPLAR \| …` | none | exists, and the body gives the count of each kind |
| 5 | Each one ends | the body lists every STRUCTURAL line with the commit that fixed it or the reason it stands; one fix round, then rows 2 to 4 again | none | in the body |
| 6 | No secret | each capture shows sample values only, and the body says which | none | in the body |
| 7 | Checks, Pages, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

### Show Geoff the look

Name: live-look
Tier: ask
Wait: the page of new setup screens.
Files: `docs/internal/plans/2026-12-25-setup-live-proof.md`
Parent: live-shots
Launch: Sonnet at medium

Minutes: 30, time clause 60. Risk class `ordinary`; Ask, since merging it is your approval of the look. It
captures the matrix again from `main` and builds one local page of every capture. It publishes nothing. The
session you talk to opens the page with `dev-browser`. "Send back" with what is wrong starts a fix.

```text
Load `cairn-pass`. Build task live-look of docs/internal/plans/2026-12-25-setup-live-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Captures | after `npm run package`, `node scripts/lab/term-shots.mjs $S/look/shots`, and the eight page captures as `live-shots` took them, into `$S/look/pages` | none | exits 0, and both folders are full |
| 2 | The page | `$S/look/index.html` shows every capture, light beside dark, then the eight page captures; `grep -o '<img' $S/look/index.html \| wc -l` | none | equals the count of captures |
| 3 | Findings | the page lists each COSMETIC line of `$S/findings.txt` that still stands | none | on the page |
| 4 | Nothing public | `grep -cE 'src="https?:' $S/look/index.html` | none | 0, and nothing is published or uploaded |
| 5 | Report | `P` gives the page's full path, says that merging approves the look, and says what a sent-back look starts; `git diff --name-only <base>...HEAD` | no file | prints `P` alone |
| 6 | Review, CI | the named rows; the body's `## For Geoff` repeats row 5's three facts | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 60 minutes.
```

### The live run on real accounts

Name: live-run
Tier: ask
Wait: the sitting that runs setup on your Cloudflare and test GitHub accounts.
Files: `docs/internal/plans/2026-12-25-setup-live-run.md`
Parent: live-command
Launch: Opus at medium

Minutes: 50, time clause 100. Risk class `ordinary`; Ask, since merging it says the live run passed. Research 10,
"live-run", has the six steps. The task session writes the run sheet `L` and stops, since it can't ask you for an
approval. The session you talk to then runs the sheet at one sitting, on `gate.carin-test.org` in
your own Cloudflare account and on `glw907-test`, and you approve Cloudflare's page twice: once to sign in and once
to remove what the run made. Until that removal, a repository on `glw907-test` holds a deploy token that reaches
every Worker and database in your account.

```text
Load `cairn-pass`. Build task live-run of docs/internal/plans/2026-12-25-setup-live-spec.md under its "Every task" rules. Each row holds on the final commit. Write the sheet and stop: run no step of it.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Sheet | `grep -cE '^[1-6]\. ' docs/internal/plans/2026-12-25-setup-live-run.md`; the six steps of research 10, "live-run", each with its exact command | no file | 6 |
| 2 | Rule | `grep -c 'Never use the \`glw907\` account' docs/internal/plans/2026-12-25-setup-live-run.md` | no file | 1, the rule quoted whole from "Every task" |
| 3 | Results | a table with a row for each of the twelve Progress rows, the snapshot's version, the time from deploy to HTTPS, the switch's label, the workflow run, the sign-in link, the rerun after Ctrl+C at the install row, and each removal, each reading "not yet run"; `grep -c '^Result: not yet run' docs/internal/plans/2026-12-25-setup-live-run.md` | no file | 1 |
| 4 | No secret | `grep -cE 'ghs_\|ghp_\|BEGIN .*PRIVATE KEY\|token=' docs/internal/plans/2026-12-25-setup-live-run.md`; the sheet says a capture never shows the sign-in link or a code | no file | 0 |
| 5 | Ready | `npx vitest run src/tests/unit/cli-setup-flow.test.ts` on `<base>` | from `live-flow` | exits 0 |
| 6 | Report | the body's `## For Geoff` says the session you talk to runs the sheet, that you approve Cloudflare's page twice, that merging says the live run passed, and what "send back" starts; `git diff --name-only <base>...HEAD` | none | prints `L` alone |
| 7 | Review, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 100 minutes.
```

### Rewrite the setup pages

Name: live-docs-setup
Tier: show
Files: `docs/admin/create-your-site.md`, `docs/admin/before-you-start.md`, `docs/admin/setup-recovery.md`, `docs/admin/setup-reference.md`
Parent: live-run
Launch: Opus at medium

Minutes: 85, time clause 170. Risk class `ordinary`. Research 12 lists what is stale on each page. The four pages
still teach the old wizard. The task loads `cairn-writing-docs` and drafts each page from its brief, with the
live run's facts from `L`. It builds only after a live run that passed, so no page describes a run that failed.
It finishes #842.

```text
Load `cairn-pass`. Build task live-docs-setup of docs/internal/plans/2026-12-25-setup-live-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Live run | `grep -c '^Result: passed' docs/internal/plans/2026-12-25-setup-live-run.md` | no file | 1 |
| 2 | Stale words | `grep -c '49152\|npm create cairn-site' docs/admin/create-your-site.md docs/admin/before-you-start.md docs/admin/setup-recovery.md docs/admin/setup-reference.md` | 4, 1, 2, 1 | 0 each |
| 3 | Kept words | `grep -ci 'keyring'` and `grep -c 'approve-install-all\|all repositories'` over the four pages, in the order of row 2 | keyring 0, 1, 4, 1; the other 0, 0, 0, 2 | `approve-install-all` 0 each; each keyring hit left is about the sign-in `cf` keeps, each all-repositories hit says setup removes such an install, and the body quotes them |
| 4 | Content | the pages teach `npx cairn new` in an empty folder, the three GitHub pages, names with no suffix, the twelve step labels of research 5 word for word, the key file and its deletion, the deploy token's reach, continuing a stopped run, each refusal, that an organization's repository isn't supported, and that a token in `CAIRN_CF_SETUP_TOKEN` is checked first and never stored | none | each is on a page, and the body says where |
| 5 | #842 | the sentence at `docs/admin/setup-recovery.md:14` | says the record lives outside the site | says where the run file and the key file live, and the body quotes it |
| 6 | Live facts | the switch's label and each time a page gives, against `L` | none | equal, and the body quotes each pair |
| 7 | Fact check | a fresh `docs-fact-checker` over the changed lines; `npm run check:docs-gate` | none; exits 0 | no finding, quoted in the body; exits 0 |
| 8 | Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 170 minutes.
```

### Rewrite the credentials pages

Name: live-docs-credentials
Tier: show
Files: `docs/admin/credentials.md`, `docs/admin/set-up-with-an-agent.md`, `docs/admin/deploys.md`, `docs/admin/own-your-domain.md`, `docs/admin/rotate-the-github-app-key.md`, `docs/admin/README.md`, `README.md`, `plugins/cairn/skills/cairn-setting-up-a-site/SKILL.md`
Parent: live-run
Launch: Opus at medium

Minutes: 80, time clause 160. Risk class `ordinary`. Research 12. These pages say where each credential lives,
and most of it changes: setup keeps nothing in a keyring, the app's key rests in one file until the first deploy,
and the deploy token is narrower than the pages say. The task loads `cairn-writing-docs` and drafts from each
page's brief. In the agent page only the token section changes.

```text
Load `cairn-pass`. Build task live-docs-credentials of docs/internal/plans/2026-12-25-setup-live-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Live run | `grep -c '^Result: passed' docs/internal/plans/2026-12-25-setup-live-run.md` | no file | 1 |
| 2 | Credentials | `grep -ci 'keyring' docs/admin/credentials.md`; the bullet at line 27 on the all-repositories installation; the registry folder in step 5 at line 54 | 12; says the third browser step installs on all repositories; names `~/.config/cairn/sites` | each hit left is about the sign-in `cf` keeps; says setup removes an install that is too wide; names `.cairn/run.json` and the key file, and the old folder only as what Welcome deletes |
| 3 | Supplied token | `grep -c 'stores it as the site' plugins/cairn/skills/cairn-setting-up-a-site/SKILL.md`; each `CAIRN_CF_SETUP_TOKEN` hit in `deploys.md` and `set-up-with-an-agent.md` | 1; 1 each | 0; each says the token is checked first, never stored, and that setup still creates the deploy token |
| 4 | Deploy token | `docs/admin/deploys.md`, lines 20 to 32 | says Workers Scripts, D1, and Workers R2 Storage write | says Workers Scripts Write and D1 Write on the one account, no expiry, and how to revoke it |
| 5 | #792 | `grep -c 'GITHUB_APP_PRIVATE_KEY_B64' docs/admin/deploys.md` | 0 | 1 or more: a first deploy never takes the key from the shell, quoted in the body |
| 6 | The key | `docs/admin/rotate-the-github-app-key.md` says setup deletes its key file after the first deploy and that deleting a file doesn't revoke a key; `own-your-domain.md` gives the address as setup now takes it | none | on the pages, quoted in the body |
| 7 | How setup starts | `grep -c 'npm create cairn-site' docs/admin/README.md docs/admin/set-up-with-an-agent.md`; `README.md` | 1 each; none | 0 each; `README.md` names `npx cairn new` |
| 8 | Fact check | a fresh `docs-fact-checker` over the changed lines; `npm run check:docs-gate` | none; exits 0 | no finding, quoted in the body; exits 0 |
| 9 | Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 160 minutes.
```

### List `cairn new` in help, and hold every screen's text

Name: live-unhide
Tier: show
Files: `src/lib/cli/root-help.ts`, `src/tests/fixtures/cli-help/**`, `src/tests/**`
Exempt: `src/tests/**`
Parent: live-run
Hold: live-look, live-docs-setup, live-docs-credentials
Launch: Opus at medium

Minutes: 45, time clause 90. Risk class `ordinary`. Research 10, "live-unhide". The command joins `cairn --help`
only after the live run passed, you approved the look, and the pages are true. One test file then holds the exact
text of every screen at 80 columns, so a later change to a word shows in a diff. The running chain left that test
for this round.

```text
Load `cairn-pass`. Build task live-unhide of docs/internal/plans/2026-12-25-setup-live-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Live run | `grep -c '^Result: passed' docs/internal/plans/2026-12-25-setup-live-run.md` | no file | 1 |
| 2 | Listed | `npm run package && node dist/cli/bin.js --help \| grep -ciE '^ +new '`; `ls src/tests/fixtures/cli-help/new.txt`; `npx vitest run src/tests/unit/cli-frame.test.ts src/tests/unit/cli-dist-spawn.test.ts` | 0; no file; exits 0 | 1; exists; exits 0 |
| 3 | Exact text | `src/tests/unit/cli-term-text.test.ts` holds one test for each of Welcome, sign-in, account, domain, Review, Progress, finished, stopped, and resumed, each comparing the lines at 80 columns with text written in the test; `grep -c "^  it(" src/tests/unit/cli-term-text.test.ts` | no file | 9 or more, and the file passes |
| 4 | Same words | each text in that file against research 8, with the live run's corrections from `L` | none | equal, and the body lists each difference with its reason |
| 5 | Checks, Pages, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 90 minutes.
```

### Put the credential code on the path map

Name: live-paths
Tier: ask
Wait: the path map line under .claude/.
Files: `.claude/skills/cairn-build/SKILL.md`
Parent: live-run
Launch: Sonnet at medium

Minutes: 20, time clause 40. Risk class `ordinary`; Ask, since the file is under `.claude/**`. Research 10,
"live-paths", names the three entries. Once it merges, a later change to setup's credential code is `auth-data`:
it takes the security reviewer and your merge. It comes last, so this round's sixteen credential modules merge
without waiting for you, which is question 2. It finishes #389.

```text
Load `cairn-pass`. Build task live-paths of docs/internal/plans/2026-12-25-setup-live-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Map | `grep -c "src/lib/cli/" .claude/skills/cairn-build/SKILL.md`; the `auth-data` line gains the three entries of research 10, "live-paths", before `migrations*/**` | 0 | 1 or more, and every path the entries name exists on `<base>` |
| 2 | Nothing else | `git diff --name-only <base>...HEAD` | none | prints `.claude/skills/cairn-build/SKILL.md` alone |
| 3 | For Geoff | the body's `## For Geoff` lists the same paths with the braces written out, for the workstation's `claude-show-merge` list, and says the session that merges changes that list at the same sitting; `gh pr view <n> --json body --jq .body \| grep -c 'src/lib/cli/'` | none | 11 |
| 4 | Review, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 40 minutes.
```

### Close the round

Name: live-close
Tier: show
Files: `CHANGELOG.md`, `MIGRATION-NOTES.md`, `docs/**`, `skills/**`
Parent: live-unhide
Launch: Sonnet at medium

Minutes: 30, time clause 60. Risk class `ordinary`. `cairn-build` "Close checklist". It writes the changelog from
each merged body's `## Changelog` line, and the migration note on the `cf` pin a made site now gets. It bumps no
version and publishes nothing. The closeout session, not this task, edits the backlog, the status page, and the
roadmap.

```text
Load `cairn-pass`. Build task live-close of docs/internal/plans/2026-12-25-setup-live-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Changelog | one entry under `## Unreleased` in `CHANGELOG.md` for each merged pull request of this spec whose `## Changelog` line isn't `none` | none | the body maps each pull request to its entry |
| 2 | Migration notes | `MIGRATION-NOTES.md` names the `cf` pin a made site now gets and whether an existing site must change its own, from `live-cf-run`'s body | none | in the file, quoted in the body |
| 3 | Records | `npm run check:consumers-must`; `npm run check:surface` | exits 0; `OK` | exits 0; `OK` |
| 4 | Pages | `git grep -n 'cairn new' -- README.md docs/admin docs/editors skills` | 15 files hold it | each hit is still true or is fixed here, and the body quotes the search |
| 5 | Listed | `npm run package && node dist/cli/bin.js --help \| grep -ciE '^ +new '` | 1, from `live-unhide` | 1 |
| 6 | No release | `git diff <base>...HEAD -- package.json \| grep -c '"version"'` | 0 | 0 |
| 7 | Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 60 minutes.
```

## Launch

The chain starts after `setup-screens` closes, on your word. The weekly usage wasn't read for this spec. Before
the start:

1. Each launch check of research 13 prints the value shown there. They hold that `format-look` and `format-close`
   merged, that the command is still hidden, and that the numbers this spec measured haven't moved.
2. `claude-worktree-busy ~/Projects/cairn-cms` exits 0.
3. The newest completed run of each workflow on `main` passed.
4. The weekly usage reads under 85 percent.

This spec waives glw907/cairn-cms at launch check 3.

Start prompt:

```text
Start the chain for docs/internal/plans/2026-12-25-setup-live-spec.md by building-from-specs "Chains": run the launch checks and the usage read, under 85 percent of the weekly usage, then arm `/loop 15m Run one chain tick for docs/internal/plans/2026-12-25-setup-live-spec.md, by building-from-specs "Chains".`
```

## Backlog and the closeout

This round closes no milestone, since #469 and five more items of `setup design` wait for the second spec. It
finishes #808, #792, #461 with #354, #405 with #401, #462, #463, #400, #468, #408, #473, #422, #424, #397, #389,
#842, #437, and #395, and it finishes #470 by another design. It finds #553, #393, and #402 stale and #807, #811,
and #508 already done. It leaves open #383, #841, and #843, and for the second spec #453, #469, #355, #356, #349,
and #560. Research 12 gives the reason and the task for each.

The closeout lands those verdicts and files three items: the gate's sweep script expects the doubled app name
this round removes (`scripts/gate/sweep.mjs:18`); the event schema and the gate's grader still name the
all-repositories approval that no longer happens; and setup is proven on Linux only, so macOS and Windows wait.
It marks route rounds `access` and `setup` done for a person at a terminal, and rewrites the next action in `docs/STATUS.md`. A full backlog sweep is due
(`check-backlog --due`), in a separate session.

## Calls Claude made

The method calls, each with its reason in the research section named:

- The first deploy runs from the owner's computer before the push, so the site is live even when GitHub's run
  fails (research 5).
- GitHub is set up by the app alone. Setup takes no user token and drops the app's client secret (research 7).
- An install that is too wide is deleted with the app's own credential, and the page opens again with the
  repository selected (research 7).
- Cloudflare shows a token's value once. A value lost before it was stored is deleted, by id or by name, and
  made again (research 6).
- The deploy token gets Workers Scripts Write and D1 Write on the one account, which is narrower than item 4 of
  the route's acceptance list. Cloudflare refuses a policy that names one Worker (research 3).
- What a run learns before the site's files exist is kept in `.cairn/run.json`, a record that adds to 0022.
- `cf` keeps its sign-in as a named profile in the system keychain, and only `cf`'s own child process is told to
  use the keychain (research 5).
- `cf` goes from 1.2.0 to 1.4.0, by `standards:dependency-upgrade`, and the engine's own copy signs in.
- The HTTPS wait looks the address up over HTTPS and then connects with TLS. This replaces the design in #470
  (research 6).
- The first mail is retried for 3 minutes and never fails setup, and setup opens the sign-in link itself.
- The push runs with the user's git settings off, and the token reaches git by environment alone (research 7).
- The round adds one dependency, `libsodium-wrappers` 0.9.0, the one GitHub's guide names (research 15).
- One HTTP client holds each provider to its own address and follows no redirect, and one scrubber cleans every
  line a person or a log sees (research 5).

Where I left the brief, each with its reason in research 16:

- The brief aimed for no question. There are three, since each needs your word.
- There are 29 tasks, where the second reader counted 18. No task is over 90 minutes, and each credential module
  is small enough for one security read.
- There are nine records, not six. Three more calls proved to be decisions a later reader would re-argue.
- The key file is JSON, not `.pem`.
- The `cf` bump sits in `live-cf-run`, not the first task, so the task that changes `cf` also proves it runs.
- The path map changes last, in its own Ask task (question 2).
- The live run installs a dev snapshot (question 1) and takes a second Cloudflare approval, for removal.
- The docs land after the live run, and the help line after the docs, so no page and no listing describes a run
  that failed. The live run's file carries a `Result:` line that those three tasks check.
- The round has two proof files: `P` for the look and `L` for the live run.
- The `Exempt:` paths repeat what you approved on 2026-12-24. Two additions: `docs/decisions/**` in
  `live-records`, which copies approved text, and the lockfiles in the two tasks that change a dependency.
- `live-records` counts its conditions from the commit it starts on, so a merge before the start changes nothing
  here.
- Three `cf` tasks also hold on `live-transport`, since they hand secrets to its scrubber. It lengthens no path.
- The brief's line number for the `cf` pin was off by one. It is `package.json:305`.
- The stale `approve-install-all` in the event schema and the app name in the gate's sweep script stay for the
  closeout, since both files are in paths a task can't change.

Not run, since this session could dispatch no subagent: a read by a session with no context, `register-check`,
and a second fact check. `vale` and `tellgrader` ran on both files.
