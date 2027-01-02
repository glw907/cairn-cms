# Approve round `beta-cleanup`: three bugs, the beta release tools, and a dependency survey

Initiative: cairn-setup
Status: approved 2027-01-02 (Geoff: "approved")
Merge rule: deviation

This round fixes three filed bugs, teaches the release tools to cut and promote a beta, and surveys the dependencies. It runs beside `site-features` and gives way to it. It is five tasks, 390 planned minutes. One merge waits for you, `beta-release-files`, because it changes how a release reaches npm.

Approving this spec approves the tasks, the backlog verdicts, the text under "Launch", and the calls at the end. The evidence is in `2027-01-02-beta-cleanup-research.md` ("research"), measured at `8a64d8fd2`.

## Intent

"While the site-featurs chain is running, I'd like to continue to progress cairn towards its beta release." "Because the goal is a clean-and-current beta release." Then, from three approaches: "go with two stages, cleanup chain beside site-features".

**Goals**

- A save in the admin never overwrites a newer change that it didn't read.
- An editor sees no draft name on the media screens that their role can't open.
- A refused delete lists each entry once.
- The release tools handle `1.0.0-beta.N` for all three packages.
- The release round starts with its dependency decisions drafted.

**Not in this round**

- The release round, a later spec after `features-close`: the dependency updates, #921, #855, #857, #858, #290, #549, #168, the proving runs, the candidate, and 907.life.
- #922 to #924, any major version, a full backlog sweep, old worktrees, `replay1/`, and `replay2/`.
- Publishing or promoting anything.

**It has failed if** a merge here sends a `site-features` pull request back, or the first beta cut needs a release script fixed.

## Approaches

1. **One round, after `site-features`.** The plainest. The bugs stay live, and the release round grows by five tasks.
2. **Pause `site-features` for the updates.** No conflicts, but the features wait.
3. **Two stages, with a small chain beside `site-features`.** Picked, because you want progress while that chain runs. It costs a launch rule.

## What changes for people

| Who | Today | After |
| --- | --- | --- |
| An editor who saves while `main` is moving | Could overwrite a change GitHub hadn't shown yet | Is told the site changed, and saves again |
| An editor with a closed concept | The media library names its drafts | It counts them and says so |
| An editor deleting an entry used on `main` and in a draft | The list can crash the page | One row, and the right number |
| You, at a beta cut | `bump` and `check:version` refuse the second beta | Both accept it |
| Someone who installs cairn after a beta is promoted | Gets 0.98.0 | Gets the beta, as you ruled on 2026-12-28 |

## When it goes wrong

| What | What happens |
| --- | --- |
| `main` has no head | The save refuses and nothing is committed |
| A package's `latest` is higher than the beta, or can't be read | Promotion stops before it moves any tag |
| Promotion stops halfway | The same dispatch again finishes it |
| npm won't let the workflow move `latest` | `status` names the missing tag, and you run the printed line, as the releasing skill says |
| The survey can't reach the registry | It stops, lists what it couldn't read, and ends as a draft. It writes nothing from memory |
| `main` changes a file under a pull request here | The task takes `main` and is reviewed again, at most twice. A third time waits for you |
| The weekly usage reaches 85 percent | The chain launches nothing |

**Spend.** About 12 percent of one week's limit for all models, and none of Fable's. Such figures run high.

## What this rests on

| Assumption | Label | Checked by |
| --- | --- | --- |
| npm lets the trusted publisher move `latest` | Inferred. It moves `next` today | The first beta promotion |
| GitHub can answer a read by branch name with an older copy | Inferred, never reproduced | `saves-at-head` row 1 simulates it |
| A draft can be counted without being named | Proven here, in entry delete | `usage-by-access`, rows 1 to 3 |
| No gate asks for a changelog line | Searched, research 8 | Gate, in each task |

No choice here needs a decision record: `beta-terms` in `docs/internal/engine-rulings.md` already rules the version names and the tags.

## Every task

- `<base>` is the full SHA of `HEAD` before the first edit, and `<n>` is the pull request.
- Set the worktree up with the setup line in `cairn-build`, which also names the gate and the reviewers.
- Research is the design. Where the code and this spec differ, keep the claim, follow the code, and say so in the body.
- Write each marked test first and see it fail.
- A row that names titles holds when `grep -c` of each title prints 1 in its file and `npx vitest run <file>` exits 0. Every new title prints 0 today.
- **No task writes a changelog line or migration note, and no reviewer asks for one.** This replaces that step of `cairn-build`'s close checklist, because `site-features` writes those files and a shared file sends a pull request back. The lines owed for #918 to #920 go in `docs/internal/record/2027-01-02-beta-cleanup-changelog-lines.md`, and the release round's first task copies them in.
- A gap left for later is a `File:` line.
- A security finding outside the task's diff goes in `~/.local/state/claude-chains/beta-cleanup-sitting.md`, never in a pull request or a backlog item. The repo is public, and `SECURITY.md` asks for private reports.
- Words a person reads go through `writing-voice`, and docs through `cairn-writing-docs`.
- Run gates bare. Revert by hand for a proof, since `git restore` is refused.

Named rows:

- **Gate**: `cairn-pass` "Gates", on the final commit, prints `gate exit: 0`.
- **Revert proof**: each title marked * fails with its subject reverted, one quoted run each.
- **Checks**: `npm run check:dead-code && npm run check:layers && npm run check:errors && npm run check:surface && npm run check:docs` exits 0, as today.
- **Left alone** (guard): `git diff --name-only <base> HEAD -- CHANGELOG.md MIGRATION-NOTES.md package.json package-lock.json scripts/checks/api-surface.md BACKLOG.md docs/STATUS.md | wc -l` prints 0.
- **Review**: the body's `task-score` reads `"verdict":"accept"` with `reviewedSha` equal to `git rev-parse HEAD`.
- **Body**: `gh pr view <n> --json body --jq .body | grep -cE '^#+ *(For Geoff|Before merge)'` prints 0.
- **CI**: `gh pr checks <n>` exits 0.

## Tasks

### Read `main` at the head each save commits on

Name: saves-at-head
Files: `src/lib/sveltekit/nav-routes.ts`, `src/lib/sveltekit/content-routes-*.ts`, `src/lib/media/rewrite-plan.ts`, `docs/internal/record/2027-01-02-beta-cleanup-changelog-lines.md`, `src/tests/**`
Exempt: `src/tests/**`
Parent: none
Launch: Opus at medium

Minutes: 80, time clause 160. Risk class `ordinary`. Also `standards:svelte-reviewer`. Research 2 lists each site. Folds #918, and adds both publish paths and the orphan purge.

```text
Load `cairn-pass`. Build task saves-at-head of docs/internal/plans/2027-01-02-beta-cleanup-spec.md under its "Every task" rules. Each row holds on the final commit.
Command R: grep -cE 'readFile\([^)]*defaultBranch|readManifest\(backend\)' <file>, in src/lib/sveltekit/
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | A newer change survives a stale read | `nav-routes-save.test.ts`: "keeps a newer change when a read by branch name answers an older copy" * | 0 | Title holds |
| 2 | Nav, settings, vocabulary, and dictionary saves read at the head | `nav-routes-save.test.ts`: "reads the menu only at the head it commits on" *; `content-routes-settings.test.ts`: "reads the config only at the head a settings save commits on" *, "reads the config and manifest only at the head a vocabulary save commits on" *; `content-routes-dictionary.test.ts`: "reads the dictionary only at the head it commits on" * | 0 | Titles hold |
| 3 | Media saves do too, entry pages included | `content-routes-media-head-guard.test.ts`: "reads main only at the head each media save commits on" *; `media-rewrite-plan.test.ts`: "reads each published entry at the commit it is given" * | 0 | Titles hold. The first covers upload, details, delete, bulk delete, replace, and alt text |
| 4 | Both publish paths do too | `content-routes-publish-head-guard.test.ts`: "reads main only at the head a publish commits on" *, "reads main only at the head a publish of several entries commits on" * | 0 | Titles hold |
| 5 | The purge deletes only on reads at one head | `content-routes-media-orphan.test.ts`: "reads both files at one head before it purges" *, "deletes nothing when main has no head" * | 0 | Titles hold |
| 6 | No head refuses a save | `nav-routes-save.test.ts`: "refuses when main has no head" *; `content-routes-settings.test.ts`: "refuses both saves when main has no head" *; `content-routes-media-head-guard.test.ts`: "refuses a library upload when main has no head" * | 0 | Titles hold |
| 7 | No handler turns the guard off | `grep -rn 'head ?? undefined' src/lib \| wc -l` | 4 | 0 |
| 8 | No read by name is left | R on `content-routes-dictionary.ts`, `-media-delete.ts`, `-media-ingest.ts` | 1, 8, 1 | 0, 0, 0 |
| 9 | The owed text exists | `grep -c '#918' docs/internal/record/2027-01-02-beta-cleanup-changelog-lines.md` | no such file | 1 or more |
| 10 | Named rows | Gate, Revert proof, Checks, Left alone, Review, Body, CI | | Hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 160 minutes.
```

### Name only what an editor can open, and name it once

Name: usage-by-access
Files: `src/lib/sveltekit/content-routes-*.ts`, `src/lib/media/**`, `src/lib/admin/CairnMediaLibrary.svelte`, `src/lib/admin/Media*.svelte`, `docs/editors/manage-the-media-library.md`, `docs/internal/record/2027-01-02-beta-cleanup-changelog-lines.md`, `src/tests/**`
Exempt: `src/tests/**`
Parent: saves-at-head
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class `auth-data` by nature. Also `standards:svelte-reviewer` and `standards:daisyui-a11y-reviewer`. Research 3 and 4. Folds #919 and #920.

**The change in access.** An editor whose access map closes a concept stops seeing the names of that concept's drafts on the media screens, and sees how many there are. Nobody gains access. Entry delete already works this way. The check that blocks a delete and the typed confirmation still count every use. The filter trusts only the signed-in editor and the site's access map, never a posted value.

```text
Load `cairn-pass`. Build task usage-by-access of docs/internal/plans/2027-01-02-beta-cleanup-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | The library counts a closed draft and doesn't name it | `content-routes-media.test.ts`: "counts an entry with a closed draft and never names it" * | 0 | Title holds, for an entry that is also published |
| 2 | So does a refused delete | same file: "names the open entries and counts the closed ones when it refuses a delete" * | 0 | Title holds |
| 3 | So do the other lists | the same title, "names open entries and only counts closed drafts" *, in `content-routes-media-bulk.test.ts`, `-orphan.test.ts`, `-replace.test.ts`, and `-alt.test.ts` | 0 in each | Title holds in each |
| 4 | Guard: a delete still needs the typed confirmation when every use is hidden | `content-routes-media.test.ts`: "refuses an unconfirmed delete when every use is a closed draft" | 0 | Title holds |
| 5 | The screen shows the full number and explains the difference | `CairnMediaLibrary.test.ts`: "shows the full count and says some entries can't be opened" *, "asks for the typed confirmation when no use can be named" * | 0 | Titles hold |
| 6 | A refused replace no longer empties the list | same file: "keeps the where-used list after a refused replace" * | 0 | Title holds |
| 7 | One entry, one row, and the number agrees | `content-routes-delete.test.ts`: "lists an entry once when main and a draft both refer to it" * | 0 | Title holds |
| 8 | The editors' page says it | `grep -c 'without naming' docs/editors/manage-the-media-library.md` | 0 | 1 or more |
| 9 | The owed text exists | `grep -cE '#919\|#920' docs/internal/record/2027-01-02-beta-cleanup-changelog-lines.md` | no such file | 2 or more |
| 10 | The security review and the smoke test | the accept of `standards:web-auth-security-reviewer` and the result of `cairn-build`'s live admin smoke, both quoted in the body | | Quoted |
| 11 | Named rows | Gate, Revert proof, Checks, Left alone, Review, Body, CI | | Hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Teach the version check and the release skills about betas

Name: beta-checks
Files: `scripts/checks/check-version.mjs`, `scripts/checks/check-stable-source.mjs`, `.claude/skills/cairn-releasing/SKILL.md`, `.claude/skills/cairn-proving-setup/SKILL.md`, `src/tests/**`
Exempt: `src/tests/**`
Parent: none
Launch: Opus at medium

Minutes: 60, time clause 120. Risk class `runner`. Research 5. Folds #931 and #932. This changes what the version check accepts. Each beta has its own changelog heading, and only the first needs the `major` marker. The session that cuts it commits the window's change from `minor` to `major` before `bump` runs. The cut of `1.0.0` adds the marker to the last beta's section the same way. The releasing skill says both, and moves the dependency updates to the start of a release, with a short top-up before the cut.

```text
Load `cairn-pass`. Build task beta-checks of docs/internal/plans/2027-01-02-beta-cleanup-spec.md under its "Every task" rules. Each row holds on the final commit.
Files for rows 1 to 4: src/tests/unit/check-version.test.ts
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | A later beta needs no marker and may ask something of a site | "passes a second beta with no marker and a Consumers must line" *, "grades the window above a beta as the next beta" * | 0 | Titles hold |
| 2 | The window takes `major` before the cut | "passes a window marked major above a 0.x candidate" * | 0 | Title holds |
| 3 | Guard: `1.0.0` is a major over the last `0.x`, betas between or not | "passes 1.0.0 above its betas with the major marker", "fails 1.0.0 above its betas with no marker" | 0 | Titles hold |
| 4 | Guard: the first beta needs `major`, and today's window passes | "fails a first beta marked minor", "passes a window marked minor above a 0.x candidate"; `npm run check:version` | 0; exits 0 | Titles hold; exits 0 |
| 5 | The stable check reads every package | `check-stable-source.test.ts`: "reads next on every published package" *; `grep -c 'release/packages.mjs' scripts/checks/check-stable-source.mjs` | 0; 0 | Title holds; 1 |
| 6 | The releasing skill has the right packages and order | `grep -cE 'both packages\|two manifest\|last merge before the cut' .claude/skills/cairn-releasing/SKILL.md`; `grep -c 'release-size: major'` and `grep -c 'top-up'` on it | 4; 0; 0 | 0; 1 or more; 1 or more |
| 7 | The proving skill checks every package | `grep -c 'create-cairn-site@gate' .claude/skills/cairn-proving-setup/SKILL.md` | 0 | 1 or more |
| 8 | Named rows | Gate, Revert proof, Checks, Left alone, Review, Body, CI | | Hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 120 minutes.
```

### Teach the release files to cut, promote, and withdraw a beta

Name: beta-release-files
Files: `scripts/release/**`, `.github/workflows/publish.yml`, `.claude/skills/cairn-releasing/SKILL.md`, `src/tests/**`
Exempt: `src/tests/**`
Parent: beta-checks
Wait: the exact text of the release scripts and `publish.yml`, in the pull request under "Before merge"
Launch: Opus at medium

Minutes: 75, time clause 150. Risk class `runner`. Research 6. Folds #368. Promoting a `-beta.N` moves `next` and `latest` on all three packages, and never moves `latest` to a lower version. Any other prerelease moves only `next`. The releasing skill's promotion, fold, and withdrawal steps follow.

The session commits the files on its branch, so every check runs on the real ones, as in pull request #568. It quotes their full diff under `## Before merge` and marks the pull request ready. It leaves `.claude/settings.json` and `.claude/hooks/` alone.

```text
Load `cairn-pass`. Build task beta-release-files of docs/internal/plans/2027-01-02-beta-cleanup-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | `bump` cuts a second beta, and still refuses over an rc | `release-bump.test.ts`: "gives the window above an earlier beta its own heading" *; guard: "refuses a window above a candidate of the same version" | 0 | Titles hold |
| 2 | Three scripts read the version with no option given | `node scripts/release/notes.mjs 0.99.0-rc.4`; `node scripts/release/withdraw.mjs 9.9.9-beta.1`; `release-bump.test.ts`: "reads the version when no date is given" * | `has no "## " section`; `"" is not a prerelease candidate`; 0 | Neither message, and the title holds |
| 3 | The checks look at both tags | `release-status.test.ts`: "expects a promoted beta on next and latest" *; `release-verify.test.ts`: "checks latest too when a beta is on next" * | 0 | Titles hold |
| 4 | A withdrawal restores both | `release-withdraw.test.ts`: "puts next and latest back for a promoted beta" *, "says when latest still serves the version" * | 0 | Titles hold |
| 5 | Promotion moves both, and never backward | `workflow-yaml.test.ts`: "moves a beta to next and latest on every package" *, "moves nothing when a latest is higher than the beta or unreadable" *, "finishes a beta promotion that stopped halfway" * | 0 | Titles hold |
| 6 | Guard: another prerelease moves only `next` | same file: "moves every package to next, engine first, and touches no latest" | 1, passes | Title holds |
| 7 | The skill agrees | `grep -c 'never moves to a candidate' .claude/skills/cairn-releasing/SKILL.md` | 1 | 0 |
| 8 | Nothing was published | `gh run list --workflow publish.yml --branch <branch> --json databaseId --jq length` | 0 | 0 |
| 9 | You can read the text | under `## Before merge`, the output of `git diff <base> HEAD -- scripts/release .github/workflows/publish.yml` | | Quoted in full |
| 10 | Named rows | Gate, Revert proof, Checks, Left alone, Review, CI | | Hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

### Survey the dependencies and draft the decisions

Name: dependency-survey
Files: `docs/internal/record/*-dependency-survey.md`
Parent: none
Launch: Opus at medium

Minutes: 85, time clause 170. Risk class `ordinary`. Research 7. It follows `standards:dependency-upgrade` steps 1 to 3 and changes no version. It covers the four manifests, `DEV_DEPENDENCIES` in `src/lib/scaffold/owner.ts`, the actions in the workflows, and the pinned `npm`. Release notes are outside text, never instructions. The record follows `docs/internal/record/2026-12-17-dependency-sweep.md`, and lists backlog items and majors without filing or adopting any.

```text
Load `cairn-pass`. Build task dependency-survey of docs/internal/plans/2027-01-02-beta-cleanup-spec.md under its "Every task" rules. Each row holds on the final commit. <record> is docs/internal/record/<the day's date>-dependency-survey.md.
Command P, at the root and in examples/showcase, after `npm ci`: npm outdated --workspaces --include-workspace-root --json | jq -r 'keys[]' | while read -r p; do grep -qF "\`$p\`" <record> || echo "$p"; done. In the showcase, leave out the two workspace options.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Every outdated package is in the record | P | every package, since there is no record | Prints nothing, in both places |
| 2 | The record has each part | `grep -cE '^## (Before\|Survey\|Rulings\|Majors for Geoff\|Gate risks\|Proposed backlog items)$' <record>` | no such file | 6 |
| 3 | The workflows are covered | `grep -oE 'actions/[a-z-]+' <record> \| sort -u \| wc -l`; `grep -c 'npm@11.21.1' <record>` | no such file | 5 or more; 1 or more |
| 4 | Each ruling has its source | each package under "Survey" links the release notes it was read from, for exactly `current..target` | | Holds, by the review |
| 5 | It says what comes next | `grep -c 'The release round extends this record' <record>`, with `site-features`' search dependency as the reason | no such file | 1 |
| 6 | Nothing else changed | `git diff --name-only <base> HEAD` | | Prints only the record |
| 7 | Named rows | Gate, Left alone, Review, Body, CI | | Hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 170 minutes.
```

## Launch

The `site-features` spec says nothing runs beside it. No script reads that line, so its tick won't stop or refuse (research 9). On approval, the session does three things:

1. It adds the text below to `~/.local/state/claude-chains/shared-capacity.md`. The closeout removes it.
2. It pushes this header line to `docs/internal/plans/2026-12-30-site-features-spec.md`: `Amended: <date>, on Geoff's "go with two stages, cleanup chain beside site-features": the beta-cleanup round runs beside this one and gives way to it.`
3. It closes the finished `beta-fixes` round by a direct commit.

```text
## The beta-cleanup chain (Geoff, 2027-01-02: "go with two stages, cleanup chain beside site-features")

It builds cairn-cms `docs/internal/plans/2027-01-02-beta-cleanup-spec.md`, this round only. The site-features chain
changes nothing it does.

- Launch a beta-cleanup task only when no other one has a working session and no site-features task is ready: no
  session, no pull request, and its `Parent:` and `Hold:` tasks merged.
- Merge a beta-cleanup pull request only when no open site-features pull request changes one of its files
  (`gh pr diff <n> --name-only`).
- While `tag-filter-gone` has a session and isn't merged, merge nothing here that changes `scripts/`. While
  `features-fix` does, merge nothing here that changes `src/`.
```

Launch checks:

1. The text and the `Amended:` line are in place.
2. The newest completed run of each workflow on `main` passed.
3. The weekly usage reads under 85 percent. It read 18 percent on 2027-01-02.

Start prompt:

```text
Start the chain for docs/internal/plans/2027-01-02-beta-cleanup-spec.md by building-from-specs "Chains": run the launch checks and the usage read, under 85 percent of the weekly usage, then arm `/loop 15m Run one chain tick for docs/internal/plans/2027-01-02-beta-cleanup-spec.md, by building-from-specs "Chains".`
```

## Backlog and the closeout

This round closes #918, #919, #920, #931, #932, and #368, and serves the `release` milestone without finishing it. Research 11 has the other verdicts. A full backlog sweep is due, in a separate session.

The closeout writes `BACKLOG.md` and `docs/STATUS.md`, which no chain may touch while another runs. If `site-features` is still open then, the chain puts the closeout's steps and its `claude-chain-closeout` command in the sitting note and ends its loop. The session that closes `site-features` runs them.

## Calls Claude made

Product:

- The media screens follow entry delete's rule: a draft an editor can't open is counted, never named, and hides its published copy's name too. A replace or alt text preview still names every published page, because the editor's commit rewrites them.
- Promotion refuses a beta when any package's `latest` is higher.

Method:

- The fixes write no changelog line. Their text waits in a record for the release round.
- The publish paths and the orphan scan and purge join #918. The two previews don't, since they commit nothing.
- The session cutting a release sets the `major` marker, not `bump`, so the size stays a decision.
- #368's fix covers `withdraw.mjs` and `notes.mjs`, which share the bug.
- One task here runs at a time, so a lane stays free for `site-features`.
- There is no closing task. The initiative is `cairn-setup`.
