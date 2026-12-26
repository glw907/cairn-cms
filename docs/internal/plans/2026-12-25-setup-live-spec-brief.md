# Spec-writer brief: round `setup-live`, from the screens to a live site

Geoff settled this design in a brainstorm on 2026-12-25 and reads the spec once, to approve it. Ask nothing while you
work. A question only Geoff can answer goes at the top of the spec, under "Questions for Geoff", with the option the
spec is drafted on. Aim for none.

## Goal

Write a spec Geoff can approve in one sitting, and its research file. The outcome: an owner runs `cairn new`, answers
the questions, approves Cloudflare and GitHub in a browser, and ends with a live site and a sign-in link. A stopped
run continues where it stopped. The round covers what is left of route rounds `access` and `setup`
(`~/Projects/initiatives/theme-garden/specs/2026-11-17-route-rounds.md`, lines 966 to 1140) for a person at a
terminal. The second spec, named under "Out of scope", takes the rest.

Write exactly two new files in this worktree,
`/var/home/glw907/Projects/cairn-cms/.claude/worktrees/spec-setup-live`, and touch nothing else in it:

- `docs/internal/plans/2026-12-25-setup-live-spec.md`, with `Status: proposed` and `Initiative: cairn-setup`.
- `docs/internal/plans/2026-12-25-setup-live-research.md`, with the evidence, measured at
  `5c5f088c663041ed1d7eced435fd0d6a2d3f3f6c`.

Don't commit, push, or open a pull request. The session that dispatched you does that. Dispatch no subagent of any
kind: Geoff limited this brainstorm's readers, and both have run. Do probes in a copy outside the repository, with
`TMPDIR=$HOME/.cache/cairn-tmp`, and remove the copies when you finish. The worktree has no `node_modules`; make your
probe copy install its dependencies there, never in the worktree. Sign in to no account, call no provider with a
credential, and create nothing in Cloudflare or GitHub. The provider measurements are done and are listed below.

Another chain, `setup-screens`, is running from the main checkout and in its own worktrees. Read its spec,
`docs/internal/plans/2026-12-24-setup-screens-spec.md`. Don't touch its files, branches, or sessions.

## Geoff's words, for the spec's Intent

- 2026-12-25: "I'd like to continue to progress cairn towards a beta release, and I'm wondering if there's work we
  could do in paralell to the setup-screens chain."
- Offered (1) design sign-in and provider setup now, (2) build the credential code as a second chain, (3) harden the
  engine or repair the proving tests: "1". Only design runs beside the running chain. His November ruling that rounds
  build one at a time stands, so this chain starts after `setup-screens` finishes.
- Offered (1) setup creates the deploy token, (2) the owner makes a narrower one by hand, (3) setup creates it and the
  docs show a swap: "1". He was told the token "covers every Worker in the account", that it "needs database access
  too, probably account-wide", that setup would state the reach plainly, and that an owner with other important sites
  could use a separate Cloudflare account.
- Offered (1) the owner creates the repository first, (2) setup creates it: "1". He was told that GitHub's install page
  starts on "All repositories", and that when the owner misses it, "setup spots it, removes the install, and reopens
  the page with the right repository selected".
- Shown the whole design below and asked whether he would change anything: "No. This sounds good and you can
  continue." That settles the design. It approves neither the spec nor a merge.
- Offered the GitHub app's key in (1) a private file in the site's folder or (2) the computer's keychain, which the
  design he saw had used: "1, assuming that's reasonable security practice." The check of that condition is under "The
  app's key".
- Standing, 2026-11-17: "build straight to the target". 2026-11-08: "I'm looking for a polished, clean, and beautiful
  codebase", with "any over-engineering or duplication removed".

## The settled design, as Geoff saw it

What the owner does:

1. Answers the questions on the screens the running chain builds.
2. Signs in to Cloudflare with a link and a code, turning on the switch that lets setup create the deploy token. If
   the switch is off, setup says so and asks again.
3. Chooses one of their Cloudflare domains. With none, setup stops before making anything.
4. Approves three GitHub pages: create the repository, create the app, and install it on that repository only.
5. Waits while setup does the rest, then opens the sign-in link.

What setup does:

- It creates the database and bucket, turns on email, and makes the first deploy from the owner's computer. Then it
  stores the deploy token in GitHub and pushes the site.
- `cf` keeps the Cloudflare sign-in. Setup signs out of Cloudflare once the site is live (told to him 2026-12-25).
- Running setup again continues where it stopped.
- The last screen names the deploy token and its account-wide reach, anything left behind, and how to revoke each.
- It removes secrets the old wizard left on disk (`~/.config/cairn/sites/*.json`, #408, his November ruling). The
  second reader advised cutting this. It stays.

Calls he was shown and didn't change:

- An unattended run can supply a Cloudflare token. Setup checks it first and uses it to create the separate deploy
  token. The supplied token is never stored as the deploy token, which closes #424. The second reader advised moving
  this to the second spec. It stays here, and the ledger entry `scope-verdict-setup-token` in
  `docs/internal/engine-rulings.md` is rewritten to match.
- Tests run against stand-ins for Cloudflare and GitHub. The spec ends with a real site on `carin-test.org`, then its
  removal, and a page of the new screens for Geoff to approve.
- Fable writes this spec.

## The app's key

One file, `.cairn/app-key.pem`, is the key's only home until the site is live. `write-files.ts:20` names `.cairn/` as
the work folder, and `generated.ts:160-178` ignores `/.cairn/` and `*.pem`. Setup deletes the file when the site is
live. Name this in the spec as a change since the design he saw, with these facts:

- GitHub's guidance is to "Consider storing your GitHub App's private key in a key vault", and it neither endorses nor
  rules out a file (<https://docs.github.com/en/apps/creating-github-apps/about-creating-github-apps/best-practices-for-creating-a-github-app>).
  The spec says plainly that a vault is stronger.
- Cloudflare's docs keep local secrets in a file in the project: "Put secrets for use in local development in either a
  `.dev.vars` file or a `.env` file", which "should not be committed to git"
  (<https://developers.cloudflare.com/workers/configuration/secrets/>). `gh` "will fallback to writing the token to a
  plain text file" when it finds no credential store (<https://cli.github.com/manual/gh_auth_login>).
- The key reaches one site's repository, with contents, workflows, and secrets write. It normally lives for minutes.
- What makes the file acceptable is therefore part of the requirement, with a test for each: it is created with mode
  0600 in one step, never written and then narrowed; its folder is 0700; it is written only after the ignore rule is on
  disk, and `git check-ignore` proves it before the first commit; it never appears in output, events, or an error; a
  symbolic link at its path is refused; it is deleted at the finish, and the finish says so. Deleting the file doesn't
  revoke the key, because the Worker holds the same key as its secret. Say that where it matters.
- The finished and stopped-run screens name the file when it is still there, and how to continue or remove it.
- On Windows a mode has no effect and the user folder's access list applies. Say so in the record.

## Method calls, settled

List these among the calls Claude made, in plain words. Verify each `file:line` at the measured commit.

1. **Order.** Questions, Cloudflare sign-in and its permission check, domain, Review, database and bucket and email,
   repository, app, install and its check, save inputs, the five local steps, build, remote migrations, first deploy
   with `--secrets-file`, custom domain and the HTTPS wait, create the deploy token, store it as the Actions secret,
   push, wait for the first workflow run, seed the owner's sign-in, delete the key file, sign out of `cf`. Review
   comes before anything is created and before GitHub, so a name edited there still matches. Welcome's four stages say
   Accounts before Review (`src/lib/cli/term/welcome.ts:8-11`), so its text changes. If a dependency forces another
   order, change it and say why.
2. **GitHub by the app alone.** No GitHub user token and no client secret. Setup signs a JWT with the app's key, reads
   the installation, and creates an installation token limited to the one repository. The manifest uses `setup_url`, no
   `request_oauth_on_install`, and no `callback_urls`. The installation id in the redirect is untrusted input: setup
   lists installations with the JWT and takes nothing from the query on trust. The manifest redirect carries a `state`
   that setup checks.
3. **A wide install** (`repository_selection` is `all`) is deleted with the JWT, and the page reopens with the
   repository selected. Reopening it without deleting doesn't narrow it.
4. **A lost token value.** A stop between creating the deploy token and storing it loses the value. A rerun deletes that
   token by its recorded id, or by name, and creates another.
5. **The secret is stored before the push**, or the first workflow fails.
6. **The deploy token** has Workers Scripts Write and D1 Write, on the one account. The spec says what each is for. R2
   isn't needed to deploy; confirm that from the generated workflow. The route's acceptance item 4 says Workers, D1,
   and R2, so note the narrower choice.
7. **Mid-run ids** (app id and slug, installation id, D1 id, token id, Cloudflare account and zone) need a home.
   `src/lib/cli/setup/state.ts` saves inputs once and refuses a changed value. A record amends 0022.
8. **`cf` session.** Setup runs `cf` with its named profile and `CLOUDFLARE_AUTH_USE_KEYRING=true`, passed to that
   child only. Both variables are withheld from every other child (`src/lib/cli/site/child.ts:12-26`). By default `cf`
   writes its sign-in to a plain file, and its keyring mode errors in a non-interactive run when no keyring exists.
   Say what setup does then.
9. **`cf` version.** Sites pin 1.2.0 (`src/lib/scaffold/owner.ts:422`, `package.json:304`), and every measurement used
   1.4.0. The first task takes the bump, by the `standards:dependency-upgrade` skill, and the spec says which binary
   signs in before the site has a `node_modules`.
10. **DNS for the HTTPS wait goes over HTTPS** (`https://1.1.1.1/dns-query`), then dials the address with the site's
    host as the TLS server name. This replaces #470's design, which asked the authoritative nameserver directly. On
    this network the router answered that query from its cache (measurement C9). Say what an owner on a network that
    blocks 1.1.1.1 sees.
11. **First mail.** Email sending is refused for about a minute after it is turned on. Setup retries on code 10202 with
    a limit. Setup itself opens the sign-in link, so it doesn't depend on that mail.
12. **Isolated git.** The push runs with global and system git config off (#397) and passes its token through
    `GIT_CONFIG_COUNT/KEY/VALUE`, so it reaches neither the argument list nor `.git/config`.
13. **One dependency** for the sealed box an Actions secret needs. The trial used `libsodium-wrappers`. Choose by size,
    upkeep, and whether Node's own crypto can do it, and cite what you read.
14. **Transport rules:** one client, a 15-second limit, no redirect followed, no second host, and a scrubber on every
    output path for each stored value, whole, in runs of eight characters, base64, and URL-encoded.
15. **The path map.** `auth-data` in `.claude/skills/cairn-build/SKILL.md:52` names no `src/lib/cli` path. The first task
    adds the credential folders.

Cases that need an owner-facing outcome, each with its sentence and a test against a stand-in: the API token switch
off; the sign-in code expired; several Cloudflare accounts; no domain; the domain's address already in use; the
repository name taken, a different name used, an existing repository with files chosen, or an organization's
repository; the app name taken; the install skipped or wide; a run over SSH, where the GitHub redirects to 127.0.0.1
don't reach the owner's browser; no network; Ctrl+C at each step; a failed first workflow run; and setup run again
after each.

`author` and the sign-in email are required inputs that no screen asks for (`state.ts:18-23`). Settle where each comes
from. `cf auth whoami --json` returns the Cloudflare email, which is a good default to show at Review and let the owner
edit. List what you choose as a change since the design he saw.

## Measurements

Taken 2026-12-25 on this workstation with `cf` 1.4.0 and the `glw907-test` GitHub account. All test resources are
deleted. Copy these into the research file as evidence, and mark each as measured by the brainstorming session. The
trial scripts are in `/tmp/claude-1000/s/737204601838/scratchpad/` (`gh4/trial.mjs`, `sit2/lib.sh`, `sit2/part1.sh`,
`sit2/part1b.sh`, `sit2/part2.sh`, `sitting/web/cloudflare.config.ts`). Quote the commands that matter, because that
folder is temporary. Leave Geoff's account id and email out of both files.

Cloudflare:

- C1. `cf auth create <profile> --no-browser --scopes account:read user:read zone:read account_api_tokens:create
  workers_scripts:write workers_routes:write d1:write workers-r2.write dns_records:edit email_sending:write` prints a
  link and an eight-character code good for five minutes. On a timeout it exits 1. Access lasts one hour.
- C2. The API token switch on Cloudflare's approval page starts off. Geoff missed it twice, with no warning from `cf`.
  `cf auth scopes --all` shows what was granted.
- C3. `cf auth whoami --json` returns `authenticated, authSource, tokenValid, email, accounts, profile, scopes,
  expiresAt`.
- C4. The session created the D1 database, the R2 bucket, and a new Worker with `cf deploy --prebuilt --secrets-file
  <file>`. The `domains` key in `cloudflare.config.ts` attached the custom domain. A deploy with a declared secret unset
  is refused. A later deploy without the file keeps the secret and the domain.
- C5. `cf accounts tokens create --name <n> --expires-on <t> --policies <json>` created the token. A policy naming one
  Worker was refused with 400, code 1001. Workers Scripts Write is `e086da7e2179491d91ee5f35b3ca210a` and D1 Write is
  `09b2857d1c31407795e75e3fed8617a1`, on `com.cloudflare.api.account.<id>`.
- C6. That token alone, with an empty home and no account id, applied all five files in `migrations/`, returned `[]` on
  a second run, and redeployed the existing Worker. In the first sitting a token with Workers Scripts Write alone also
  made a first deploy.
- C7. With access expired, two `cf` calls at once under the profile both exited 0, and so did a third. The sign-in had
  renewed itself.
- C8. After `cf auth delete <profile>`, the deploy token still listed Workers and databases.
- C9. After the deploy, `dig` sent to the zone's own nameserver returned no address for the site, though the address
  existed. The replies carried the `ra` flag and no `aa` flag, so something on the network answered from a cache.
  `https://1.1.1.1/dns-query` returned the address at once, and the site answered there. The time from deploy to HTTPS
  was not measured.
- C10. `cf email-sending subdomains create --name <host> --zone <zone>` turned on email, with return path
  `cf-bounce.<host>`. It added three MX records, a DKIM record, an SPF record, and a DMARC record. Sending was refused
  with 400, code 10202, `email.sending.error.email.invalid`, and accepted 71 seconds after onboarding, on try 11.
  The accepted message reached a mailbox outside Cloudflare within seconds, with DKIM and SPF passing.
- C11. `cf email-sending subdomains delete` removed every record but `_dmarc.<host>`. An undo must delete that one.
- C12. `cf d1 query <id> --sql` reads and writes rows.
- C13. An owner needs the Super Administrator role or the API Token Provisioning role to create the token
  (<https://developers.cloudflare.com/changelog/post/2026-10-01-account-api-token-provisioning/>). Say what one without
  it sees.

Not measured: a member without that role, an account with several accounts, `cf auth create` with no keyring, an apex
domain with an existing record, and any of this on macOS or Windows. Carry each as an assumption, with the task that
meets it first.

GitHub:

- G1. `https://github.com/new?name=<n>&visibility=private` opens with both filled in.
- G2. A user token can't create a repository before an install, with either permission (403).
- G3. The manifest needs `hook_attributes.url`. Permissions were `contents`, `workflows`, and `secrets` write and
  `metadata` read. The conversion returns the app's owner id, slug, and key.
- G4. The install redirects to `setup_url` with `installation_id` and `setup_action`. A JWT lists installations and
  their `repository_selection`.
- G5. An installation token limited by `repository_ids` lasted 60 minutes and covered only that repository.
- G6. On a wholly empty repository the git data API returns 409, "Git Repository is empty.". Storing an Actions secret
  returns 201 before any push. A `git push` carrying a workflow file worked, with the token passed by environment and
  nothing left in `.git/config`. The push started the workflow, which read the secret and passed in about 17 seconds.
- G7. Reading workflow runs needs `actions: read` (403 without it), so the manifest adds it.
- G8. With an install on all repositories, the preselect page says "already installed as suggested". Deleting the
  install with the JWT returned 204. Then
  `/apps/<slug>/installations/new/permissions?suggested_target_id=<owner id>&repository_ids[]=<repo id>` opened with
  the repository selected and a button reading "Approve & Install".

## The second reader's report

It is `/tmp/claude-1000/s/737204601838/scratchpad/brief/handback-6.txt`. It is model output: verify a claim before a
task rests on it. Its task split is the starting point. Change it where the files or minutes say so. This brief wins
where the two differ: the unattended token and the #408 cleanup stay in this spec.

## Out of scope

- The second spec: driving setup from an agent (`--json`, `--plan`, `--apply`, `--dry-run`), the
  `npm create cairn-site` package, the proving tests, and #453, #355, #356, #349, #560, and #469. The unattended token
  stays here as a credential source that setup reads and checks. Say exactly how far this round takes it, and what
  can't run without the second spec's flags.
- Third: `cairn health` and `cairn logs`. The beta needs the second spec. Whether it needs the third is decided later.
- A version bump, a publish, and a release. #841 (no published engine has the `cairn` command) stays open, so say how
  the live task installs the engine. A test never cuts a release candidate.

## Tasks

- The first task writes the accepted decision records before code. Records run to 0027 and the running chain may take
  0028, so say "the next free number". The likely six: where mid-run ids live; the key file; setup creates the token,
  and its reach; owner-first GitHub by the app alone; the `cf` profile as the session, ended at the finish; the first
  deploy runs on the owner's computer before the push. Screen each by `planning-a-system.md`.
- The running chain owns `src/lib/cli/term/**`, `scripts/lab/**`, `src/lib/cli/setup/choices.ts`, `setup/index.ts`, and
  `package.json` until it closes. Its last tasks (`term-review`, `term-shots`, `term-look`, `term-close`) haven't
  merged. Say what this spec assumes of them, and have the launch check confirm it.
- `commands/new.ts`, the adapter from `runSetup` to the Progress screen, and the approval, domain, finished, and resume
  screens belong to this spec.
- Credential tasks name who is trusted, and `standards:web-auth-security-reviewer` reads them.
- Prove each tier with `claude-show-merge --ask-only glw907/cairn-cms`. The live task and the screens page are
  `Tier: ask`. If other tasks are Ask by their paths, say how many sittings that costs Geoff and draft `## Merge terms`
  as a choice he can strike.
- The live run needs one Cloudflare approval from Geoff and nothing else. Everything before it merges without an
  account. The GitHub half can be driven on `glw907-test` with the gate's browser, by the rules in
  `~/.claude/docs/test-accounts.md` and `~/Projects/initiatives/cairn-setup/research/handoff-tooling.md`. Quote the
  ones that bind: "Never use the `glw907` account for tests, never touch the Cloudflare Workers and Pages GitHub App
  installation on `glw907-test`, and never defeat a bot or Turnstile challenge." Cloudflare's approval click is
  Geoff's. A task session can't ask him, so say how the live run meets him: which session runs it and what it prepares
  first. It removes what it adds, the `_dmarc` record included, and lists what it couldn't remove. An app is deleted
  through its settings page.
- A change to a held path (`.github/**`, `scripts/release/**`, `.claude/settings*`) goes in the pull request as exact
  text under `## Before merge`.
- `docs/admin/credentials.md` lines 27 to 29, 51, and 54 are stale, and so are the pages that describe the old flow.
  Say which pages this round rewrites, by the `cairn-writing-docs` skill, and whether `cairn new` appears in the
  command list at the end. My call is that it does once the live run has passed.
- Minutes come from like tasks in `task-report --repo cairn-cms`. No task is over 90. Show the longest path and the
  round's share of the weekly limit.

## Backlog

Run the `standards:backlog-sweep` scoped sweep yourself, with no subagent, for milestone `setup design`
(`BACKLOG.md:33-105`) and for the On touch items your files match. The starting verdicts, each to verify:

- Done but still open: #811, the manifest half of #807, and the code half of #792.
- Closed by rulings: #424 and #473. The running chain closes #464. Stale: #553.
- This round: #808, #792's docs, #422, #397, #470, #437, #408, #468, #405, #461, #462, #463, and #400. Look at #389,
  #393, #508, #841, and the blog half of #807 too.
- Second spec: #453, #355, #356, #349, #560, and #469.

Name the `BACKLOG.md`, `docs/STATUS.md`, and `ROADMAP.md` edits the closeout makes, so that approving the spec approves
them.

## Read first

- `~/.claude/skills/building-from-specs/SKILL.md`, with `references/writing-a-spec.md`, `chains.md`, and
  `planning-a-system.md`. They govern the spec's every part.
- The skills `cairn-build`, `cairn-pass`, `cairn-judging-scope`, `cairn-writing-engine-code`, `cairn-proving-setup`,
  and `writing-voice`.
- `docs/internal/plans/2026-12-24-setup-screens-spec.md` and its research file, for the shape to imitate, and that
  round's merged pull requests, for each `## Planning misses` line that bears on these files.
- `docs/decisions/` 0001, 0013, and 0022 to 0027, and `docs/internal/engine-rulings.md`.
- `~/Projects/initiatives/cairn-setup/specs/2026-11-08-cairn-new-design.md` and `research/`. The design was drawn for
  the deleted Go tool, so it is a source of behavior and stale on mechanism.
- `scripts/gate/README.md`, for the live run's harness.

## Settled, not to re-ask

- No edit to `BACKLOG.md` or `docs/STATUS.md` by a task. Only the close task writes `CHANGELOG.md` or
  `MIGRATION-NOTES.md`.
- No Fable is spent by any builder, reviewer, or grader.
- The chain starts after `setup-screens` closes, on Geoff's word. The usage ceiling is the default 85 percent.

## Finish

Run every command a goal names, and record what it prints today. Keep the spec inside `writing-a-spec.md`'s word limits,
counted with `grep -v '^ *|' <spec> | wc -w`. Run
`claude-chain-stops docs/internal/plans/2026-12-25-setup-live-spec.md --repo glw907/cairn-cms`. Give the start prompt in
the form `building-from-specs` "Chains" gives.

Report the two paths, the word count, a table of tasks with tier, minutes, parent, and model, the `claude-chain-stops`
output, each departure from this brief with its reason, each change since the design Geoff saw, and any question you
couldn't resolve.
