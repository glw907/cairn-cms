# Spec-writer brief: round `setup-local`, the part of setup that needs no account

Geoff settled this scope in a brainstorm on 2026-12-23 and will read the spec tonight, before the chain starts.
Ask nothing while you work. A question only Geoff can answer goes at the top of the spec, under "Questions for
Geoff", with the option the spec is drafted on.

## Goal

Write a spec Geoff can approve in one sitting, and its research file. The outcome: cairn can do the part of setup
that happens on the owner's own computer. It is a re-cut of two rounds of the approved route, taken early: the
local half of `setup-1` (round 14) and the blog set of `basics-3` (round 12), in
`~/Projects/initiatives/theme-garden/specs/2026-11-17-route-rounds.md`.

Write exactly two new files in this worktree, `/var/home/glw907/Projects/cairn-cms/.claude/worktrees/setup-local-spec`,
and touch nothing else there:

- `docs/internal/plans/2026-12-23-setup-local-spec.md`, with `Status: proposed`.
- `docs/internal/plans/2026-12-23-setup-local-research.md`, with the evidence, measured at the full SHA of
  `origin/main` when you start.

Don't commit, push, or open a pull request. Dispatch no reader. The session that dispatched you does both. Do
probes in a copy outside the repository, with `TMPDIR=$HOME/.cache/cairn-tmp`, and remove the copies when you
finish. Dependencies are already installed in this worktree.

## Geoff's words, for the spec's Intent

- 2026-12-23: "I'd like to continue the process towards the beta release of cairn with an 8-12 hour overnight run."
- 2026-12-20: "The beta happens when we have a tool ready to take on my first production site." That site is
  907.life, "since it's the least complex."
- 2026-12-23, offered (1) the parts of `cairn new` that need no account, (2) events, the route's next round, and
  (3) sign-in and account access: "1". Events, search, and the contact form move behind the beta.
- 2026-12-23, to the design below: "nothing missing, write the spec".
- 2026-11-17: "build straight to the target". No task builds what a later round replaces.
- 2026-11-08: "Starter text is in the house register, with a Contact page and an archive, standard across themes. A
  friendly starter set and a separate conformance set."

## The settled design

1. **Blog starter set.** `sets/blog` takes the seven how-to posts and the About, author, and Contact pages now in
   `scripts/catalog/demo-content/`. The posts carry no tags. One copy of the content remains.
2. **The setup steps.** A runner over an ordered step table. It resumes a stopped run from a git-ignored file in the
   site folder that holds no secret. What the Cloudflare and GitHub steps will produce is input to these steps, and
   tests inject fixtures. No `--plan`, no `--apply`, and no event schema: the provider steps shape those.
3. **Safer installs.** Install scripts are off, the lockfile is committed, and the generated deploy and check
   workflows run `npm ci --ignore-scripts` (#423). Every child process starts through
   `src/lib/cli/site/child.ts` with no Cloudflare or GitHub token in its environment, and the lint rule allows
   `node:child_process` in that file alone (#812).
4. **Fixes along the way.** A new site builds with no step of its own (#807). The stock index is written with the
   site's files (#811). `cairn update` starts npm in a way that works on Windows (#810). The last task, first to
   drop, fixes `cairn give-back` for a route a new version dropped (#809).
5. **No `cairn new` yet.** Nothing of this shows in `cairn help` until the provider steps exist.
   `scripts/build/write-site.mjs --new` calls the library's code.
6. **Proof.** A test stops and resumes setup after each step, builds the Survey blog it made from fixture inputs,
   and passes `cairn doctor` on it.

Geoff also saw these calls: measuring `cf auth login` leaves this round and happens in a sitting with him before
the next; the roadmap records the reorder; approving the spec approves its tasks' merges in advance, except a task
that touches sign-in, CI, or the repo's checks; the chain stops launching at 95 percent of weekly usage.

## A reader's findings on this design

A Fable reader checked the design against `cd74ffcac`. Verify each before a task rests on it, and record the
output. The spec follows them unless your probe shows otherwise.

**The step boundary.** The older designs write the Cloudflare config before or after the first commit, and a
committed lockfile forces the install before the pushed commit. Draft these steps, whose ids round `setup` keeps:
`write-files` (the record, the site name, the set, the stock index), `install`, `manifest`, `write-config` (the
Cloudflare config and the `migrate` scripts, from `CloudflareResources`), and `commit`, which makes one commit.
Check whether `manifest` can run before `write-config`, and order the two by what you find. Round `setup` then puts
its GitHub steps before `write-files`, because the record schema requires the App's ids, and its database and bucket
steps anywhere before `write-config`.

- `write-files` tolerates the `package.json`, `node_modules`, and lockfile a launcher leaves. `write-site.mjs`
  refuses a non-empty folder today.
- Each step has an id, a `run`, and a `done` that a resume asks first and that reads the disk. State goes under
  `.cairn/`, which `generated.ts` already ignores.
- The set's `site.config.yaml` is laid over the owner's, so the site name is an input that must survive it.
- #807: the `manifest` step fixes it for both kinds, with no new release of the organization set. An empty blog no
  longer arises once the set exists.

**The blog set and the catalog.** `publish.mjs` switches Waymark's and Survey's demos to a set's path once
`sets/blog/cairn-set.json` exists. That path reads `pages/home.md` and the set's `site.config.yaml`, which the demo
content doesn't have. `catalog.yml` runs on any pull request that touches `sets/**`. A merge to `main` uploads
`sets/blog/1.0.0.tgz` to the live catalog, create-only, and every later edit needs a version bump. So one task makes
every edit to the set: its config, a demo-name rule for a set with no home page, #484's wording, #388's ruling that
the set ships no tag vocabulary, and the set's manifest. The content's fragment and starter image move with it. The
reader's list of files to repoint is `made-site.mjs`, `viewer/site.mjs`, `demo.mjs`, `demo-content.test.mjs`,
`viewer-waymark.test.mjs`, `conformance.test.mjs`, and `conformance/README.md`. Build the list again by search. Show
that no baseline and no theme version changes.

**Install scripts off is unmeasured.** This is the least-proven point, so probe it first, on a copy of the showcase
and on a site `write-site.mjs --new` makes: `npm ci --ignore-scripts`, then the type check, the build, a preview
that answers, and `cairn doctor`. Use flags, not an `.npmrc`. npm also skips a site's own `pre` scripts under that
flag, so check that no generated script relies on one. The `install` step writes the lockfile, and the lockfile is
no `siteFiles` row. `cairn update` takes the same flag. If a site can't build with scripts off, say so at the top of
the spec and draft the narrowest exception.

**Children's environment.** Use a deny-list, matched without case on Windows: `CLOUDFLARE_API_TOKEN`,
`CLOUDFLARE_API_KEY`, `CLOUDFLARE_EMAIL`, `GITHUB_TOKEN`, `GH_TOKEN`, `GITHUB_APP_PRIVATE_KEY_B64`, and cairn's own
token names. An allow-list breaks npm and git settings that the test harness and real machines rely on. `runChild`
takes an `env` of additions, so round `setup` can hand one child its token. `commit` runs `git init` on the record's
branch, takes the author as an input, and adds files by path. #397 stays with round `setup`. CI has no Windows
runner, so #810's row says "not proven on Windows" and tests the command line it would start.

**Checks a builder trips on.** `check:dead-code` fails on a runner no command reaches. Add a `knip.jsonc` entry with
its reason, never an edit to `scripts/checks/dead-code-baseline.json`. Every failure is a registered `CairnError`.
`/scaffold`'s types don't change, and `write-site.mjs` keeps its path. With those rules, no task needs a file under
`scripts/checks/**`. Prove it per task.

**The proof's cost.** The site-copies harness measures 752 MB a copy, 7.4 s to install, 13.6 s to build, and 4.2 s
for doctor. An offline install without a lockfile fails, so the test seeds the showcase's lockfile. Stay inside the
CI step's 20-minute cap, since raising it edits a workflow.

**Order.** The reader proposed: blog set; `child.ts` and #810; the runner with #811 and #807; the proof; #809; the
generated workflows; the lint rule. The last two are Ask under Geoff's exception and nothing builds on them. Split
any task past 90 minutes, and let `Parent:` lines follow real needs.

## Read first

- `~/.claude/skills/building-from-specs/SKILL.md` and `references/writing-a-spec.md`, `references/chains.md`, and
  `references/planning-a-system.md`. They govern the spec's every part.
- The skills `cairn-build`, `cairn-judging-scope`, `cairn-writing-engine-code`, and `writing-voice`.
- `docs/internal/plans/2026-12-20-site-cmds-spec.md`, for the shape to imitate, and its research file. Also
  `2026-12-22-survey-spec.md`, whose `Launch` section is the newest.
- `docs/decisions/`, records 0008 to 0021, and `docs/internal/engine-rulings.md`.
- `~/Projects/initiatives/theme-garden/specs/2026-11-17-route-target.md`, "The seam between the command and the
  engine", "The `cairn` command", and "What a made site contains".
- `~/.local/state/desk/handover/2026-11-17-cairn-command-design.md`, "What each command has to do", "Credentials",
  and "One command from keystroke to provider call".
- `~/Projects/initiatives/cairn-setup/specs/2026-11-08-cairn-new-design.md`, "The watch plan", "Failures and
  limits", and "Starter content".
- The merged `site-cmds` and `survey` pull requests' `## Planning misses`
  (`gh pr list --repo glw907/cairn-cms --state merged --limit 30`). Trace each `[file-list]` and `[mechanism]` miss
  that bears on these files.

## Backlog

Run the `standards:backlog-sweep` scoped sweep for milestones `setup design` and `theme rounds` and for the On touch
items your files match. This round closes no milestone. It takes #423, #484, #807, #809, #810, #811, #812, and the
parts of #388 and #481 about the blog set. Say what each leaves. #808, #792, #389, and the rest of `setup design`
wait for the provider rounds.

The closeout also moves events, search, and the contact form behind the beta in `ROADMAP.md` and the backlog's
milestone order. Name those edits in the spec, so that approving it approves them.

## Settled, not to re-ask

- No credential, keyring, Cloudflare call, or GitHub call enters this round. No test touches a real account.
- No version bump and no npm publish. No task writes `CHANGELOG.md`, `MIGRATION-NOTES.md`, `BACKLOG.md`, or
  `docs/STATUS.md` before the round's last task or closeout, as `writing-a-spec.md` and `cairn-build` divide them.
- The package becomes unscoped `cairn-cms` at the beta (Geoff, 2026-07-02). This round keeps today's name.
- No Fable is spent by any builder, reviewer, or reader.

## Questions for Geoff

Keep to what only he can answer. Two are known:

1. The advance merge. Give it as a `## Merge terms` section with a `Covers:` line. Quote his answer to the design
   ("nothing missing, write the spec"), which held these words: "Approving the spec would also approve merging its
   tasks in advance, except any that touch sign-in, CI or the repo's own checks. Those wait for you." No covered task
   may change an Ask-only path. List them with `claude-show-merge --ask-only glw907/cairn-cms`.
2. Merging the blog set publishes `sets/blog` 1.0.0 to the live catalog. A published version can't be replaced, and
   a fix ships as 1.0.1. He hasn't been told this. Draft the set's task as `Tier: ask`, outside the merge terms, and
   run it where its wait holds nothing else, or show what it holds. Name the option passed over: covering it too.

## Size and models

You are Opus at high. The target is about 600 planned minutes. Take each task's minutes from like tasks with
`task-report --repo cairn-cms`. Usage read 62 percent of the week before the brainstorm, and the ceiling is 95. Read
it again with `claude -p "/usage"`, and give the round's share at 32 planned minutes a point.

The chain starts tonight from Geoff's machine. Give the start conditions, each with its command, and the start prompt
in the form `building-from-specs` "Chains" gives, naming the 95 percent ceiling. Keep the spec inside
`writing-a-spec.md`'s word limits, counted with `grep -v '^ *|' spec.md | wc -w`. Run `claude-chain-stops` on it.
Run every check that can run today, and record what it prints.

Report the two paths, the word count, the tasks with tiers, minutes, and parents, the `claude-chain-stops` output,
the scripts-off probe's result, where you departed from this brief and why, and any question you couldn't resolve.
