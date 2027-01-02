# Research for round `beta-cleanup`

The evidence behind `2027-01-02-beta-cleanup-spec.md`. Everything was read on 2027-01-02 from `origin/main`, at `dab860a68`. `main` then moved to `8a64d8fd2` (pull request #576), which changes no file cited here except `CHANGELOG.md`, and the `check-version` cases were run again on that text. A line marked **inferred** was reasoned from the code or the docs and not run.

## 1. What Geoff said

- "While the site-featurs chain is running, I'd like to continue to progress cairn towards its beta release."
- "This could also include dependancies updates or a collection of smalll cleanup tasks."
- "Because the goal is a clean-and-current beta release."
- "go with two stages, cleanup chain beside site-features"
- "This looks good.", to a design whose first stage was: close out old records, fix #918 to #920, teach the release tools the beta numbering, all three packages, and moving `latest` ("Some of these files need your approval before they merge"), and survey the dependencies without changing any version.

He chose between two stages, one round that waits for `site-features`, and pausing `site-features` for the updates.

## 2. Saves that read `main` by name (#918)

A save notes the head of `main`, then reads the file by branch name. If GitHub answers that read with an older copy, the guard on the commit still passes, and the commit overwrites the newer change. Read in the code, not reproduced against GitHub.

Searches, all over `src/lib`:

| Search | Hits |
| --- | --- |
| `grep -rnE 'readFile\([^)]*defaultBranch'` | 30: 29 in `sveltekit/`, 1 in `media/rewrite-plan.ts` |
| `grep -rnE 'readManifest\(backend\)'` | 12 |
| `grep -rn 'head ?? undefined'` | 4 |
| `grep -rn 'no head)'` | 9 |
| `grep -rn 'backend.commit('` | 16 |

What changes, under `src/lib/sveltekit/` unless the row says otherwise:

| File | Head noted | Reads by name | A null head today |
| --- | --- | --- | --- |
| `nav-routes.ts`, `navSave` | 198 | 199 | Guard turned off (212) |
| `content-routes-settings.ts`, `settingsSave` | 411 | 412 | Guard turned off (428) |
| same, `vocabularySave` | 540 | 541, 556 | Guard turned off (574) |
| `content-routes-dictionary.ts` | 55 | 59 | Refused (56) |
| `content-routes-media-delete.ts`, `mediaDelete` | 133 | 145, 162 | Refused (135) |
| same, `mediaBulkDelete` | 272 | 280, 295 | Refused (274) |
| `content-routes-media-metadata.ts`, `mediaUpdate` | 193 | 201 | Refused (195) |
| same, `mediaReplace` | 355 | 367, 394, and the entries `planMediaRewrite` reads (395) | Refused (357) |
| same, `mediaAltPropagate` | 561 | 569, 585, and the entries `planMediaRewrite` reads (586) | Refused (563) |
| `content-routes-media-ingest.ts`, `mediaLibraryUpload` | 234 | 235 | Guard turned off (245) |
| `content-routes-entry-write.ts`, publish of several entries | 513 | 530 | Refused, after the reads (573) |
| same, publish of one entry | 180 | 191 to 192, 266, 277 | Refused, after the draft is saved (445) |
| `src/lib/media/rewrite-plan.ts`, `planMediaRewrite` | none | 105, each entry body | No head of its own |

`content-routes-entry-write.ts` is in. Both publish paths note the head, read by name, and commit to `main` guarded by that head, which is the fault #918 describes. A plain save is out: it commits to the entry's own branch and notes no head, and the test 'reads no default-branch head for a save' holds that.

`planMediaRewrite` takes an optional commit id for the published entries it reads, and uses the branch name when none is given. A replace builds each new page body from that read, so the same fault loses the same kind of change.

Design:

- Each save notes the head, refuses when it is null, then passes the head as the ref of every read of `main` that feeds the commit. `ctx.readManifest(backend, ref)` (`content-routes-context.ts:321`) takes a ref already.
- `noHead(backend)` (`content-routes-entry-destructive.ts:96`) moves to a module the saves can share, and replaces the hand-written copies of its line.
- Each refusal uses the message its handler already shows for a conflict: `COMMIT_RACE_MESSAGE` in nav, and `MANIFEST_CONFLICT_MESSAGE` in the media library.
- The publish of one entry keeps its order. With a null head it still saves the draft and then refuses, as the test 'refuses with the calm conflict' expects. Its reads use `guardedHead ?? backend.defaultBranch`.

Four handlers note no head and make no commit:

| Handler, in `content-routes-media-*.ts` | Lines | Ruling |
| --- | --- | --- |
| `mediaOrphanPurge` | 442, 450 | In. It deletes stored files for good on the strength of two reads, so both come from one commit. A null head gives its existing 503. |
| `mediaOrphanScan` | 372, 382 | In, the same way, so the list and the purge agree |
| `mediaReplacePreview`, `mediaAltPreview` | 272, 489, 500 | Out. They only report, and the apply step reads everything again at its own head |

Out, because they load a page or read at the head already: `nav-routes.ts:130`, `content-routes-settings.ts:345,456,486`, `content-routes-media-library.ts`, the list, shell, and entry reads, `content-routes-entry-write.ts:337`, `content-routes-entry-revert.ts:112`, and entry delete and rename, which commit `c5283938d` (pull request #545) fixed. That commit is the model.

Tests reuse `mainReadRefs(gh)` and `headlessBackend()` from `src/tests/unit/_main-reads.ts`. The model title is 'reads main only at the head it commits on' (`content-routes-delete.test.ts:225`).

## 3. Who sees which entry on the media screens (#919)

An editor's access map can close a concept. Entry delete and rename already follow one rule (`splitDrafts` and `closedDeleteRefusal`, `content-routes-entry-destructive.ts:101,175`): published entries are named, a draft in a closed concept is only counted, and an entry with a closed draft goes unnamed even when its published copy also counts. The media screens don't.

Usage rows leave the server in five places. `grep -rn 'buildUsageIndex' src/lib` finds the callers: four in `content-routes-media-delete.ts` (162, 295, 382, 450), one in `content-routes-media-library.ts` (121), and one in `src/lib/media/rewrite-plan.ts` (91).

| Where | What it sends |
| --- | --- |
| `content-routes-media-library.ts:115-124` | `usage[hash]`, a count and every row, as load data |
| `content-routes-media-delete.ts:177-191` | Every row in the 409 of a refused delete |
| The result of a bulk delete, `src/lib/media/bulk-delete-plan.ts` | `skipped[].usage` |
| The result of the orphan scan, `src/lib/media/orphan-scan.ts:41,77` | `brokenRefs[].usage` |
| The replace and alt text previews, `content-routes-media-metadata.ts:112,146,311,533` | `branchDelta`, each draft's branch name and entries |

The log records carry counts only, so they stay.

Design, on the server:

- Lift `splitDrafts` and `closedDraftsSentence` into a helper that entry delete, entry rename, and the media handlers share.
- Drop each row, published or draft, whose concept and id has a draft in a concept closed to this editor.
- `count` and `foundIn` stay the full number of distinct entries.
- The typed confirmation and the check that blocks a delete use the full set, as now.
- `skipped[]` and `brokenRefs[]` gain a `count`. Each preview gains a number for the drafts it can't name, and lists no branch that holds an entry in a closed concept. None of these types is in `scripts/checks/api-surface.md`. `MediaUsageInfo` and `ContentFormFailure` are in it, so they gain no field.
- A preview keeps every published entry in its list, because the editor's own commit rewrites those pages.

Design, in the components:

- `CairnMediaLibrary.svelte` takes each number from `count` or `foundIn`, never from the length of a list: `deleteInUse` (362), the dialog's count, and "Where used" (1042 to 1047), whose number counts rows today. Where the number is higher than the names, it adds the sentence entry delete uses, "Another editor has unpublished edits in N entries you can't open."
- "No references found" shows only when the count is zero.
- A refusal with no named rows opens the slide-over with the server's `error`, which carries the whole refusal.
- `breakingRows` (356) uses a refusal's rows only when it has some. `mediaReplace` always refuses with `usage: []`, and today that empties the list, so the delete dialog then says "No references found" for an image in use. The server still refuses that delete.
- `MediaBulkDeleteDialog.svelte:86-88` and `MediaOrphanTools.svelte:502` use the new `count`. `MediaReplaceDialog.svelte:512-520` and `MediaAltFillDialog.svelte:385-397` add the number of hidden drafts.

The editors' page that describes these lists is `docs/editors/manage-the-media-library.md:70,100,138`. `docs/editors/publish-and-history.md:119-121` already describes the rule for entry delete, and no page under `docs/admin/` describes either.

The change in access: an editor whose access map closes a concept stops seeing the ids of that concept's drafts on the media screens. An owner, and an editor with no closed concept, sees what they see now. Nobody gains access to anything.

## 4. An entry listed twice (#920)

`deleteEntry` (`content-routes-entry-destructive.ts:307-337`) maps every row that refers to the entry, so one that refers to it on `main` and in a draft appears twice, and `n` counts it twice. `ConceptList.svelte:427` and `EditNotices.svelte:84` key the list by concept and id, and Svelte stops on a repeated key.

The fix keeps one row for each concept and id, and prefers the published row, which has a link. `n` is the length of that list, for the message and the log. The task also checks the list of pending includes at 254 to 283 for the same fault. The closed branch already counts with `distinctEntryCount`.

## 5. `check-version` and the beta headings

`beta-terms` in `docs/internal/engine-rulings.md` sets the names: betas are `1.0.0-beta.N`, and `latest` moves with `next` when one passes the release gate.

A probe imported `checkVersion` and gave it edited copies of `CHANGELOG.md`:

| Case | Today | After |
| --- | --- | --- |
| The window as it stands: `minor`, above `0.99.0-rc.4` | Passes | Passes |
| The same window marked `major` | Fails, graded as a cut to `0.99.0` | Passes |
| A cut to `1.0.0-beta.1` marked `major` | Passes | Passes |
| A cut to `1.0.0-beta.1` marked `minor` | Fails | Fails |
| `1.0.0-beta.2` over `1.0.0-beta.1`, no marker | Fails | Passes |
| A window above `1.0.0-beta.1`, no marker, with `Consumers must:` | Fails, graded as `1.0.0` | Passes, graded as `1.0.0-beta.2` |
| `1.0.0-beta.2` with a `major` marker | Passes | Passes |
| `1.0.0` renamed from `1.0.0-beta.2`, marked `major` | Passes | Passes |
| The same with no marker | Fails | Fails |

Design:

- In `checkVersion`, a `-beta.` heading directly above a prerelease of the same core returns `prerelease` and needs no marker. The rule names betas only, so the release candidate tests at lines 131, 139, and 156 of `check-version.test.ts` keep their answers.
- In `checkUnreleasedWindow`, a window above `X.Y.Z-beta.N` is graded as `X.Y.Z-beta.(N+1)`. A window marked `major` above a `0.x` prerelease is graded as `1.0.0-beta.1`. Any other window is graded as today.
- `1.0.0` stays a major over the last `0.x`, with no change to the code. `bump` renames the last beta's heading, and that section has no marker, so the check fails until someone adds one. `check-stable-source` allows a marker line in the stable's diff (`SIZE_MARKER`, line 23), so the session adds `major` to the last beta's section and commits it before `bump`. The releasing skill says so.

The "After" column was run on a patched copy of the script with these two rules, outside the repo.

Who sets `major`: the check allows it ahead of the cut. The session that cuts `1.0.0-beta.1` changes `minor` to `major` in the window and commits that, and `bump` then finds a clean tree. The other choice was for `bump` to write the marker. That would let a script declare the size that the marker exists to make a person declare, and it would put the rule in a file that waits for Geoff.

`check-stable-source.mjs:18` keeps its own list of two packages (#931). `scripts/release/packages.mjs` imports nothing, so importing its list makes no cycle. `verify.mjs:16` and two tests import from `check-stable-source.mjs`, so it keeps exporting `PACKAGES`.

What the skills say that is wrong, by `grep -n`:

| File and line | Now | Task |
| --- | --- | --- |
| `cairn-releasing/SKILL.md:67,226` | "both packages" | `beta-checks` |
| `:54-58,179-183` | The dependency sweep is the last merge before the cut | `beta-checks` |
| `:113` | Names only the `minor` marker | `beta-checks` |
| `:185` | "seven files", "two manifest versions". It is six files and three manifests | `beta-checks` |
| `:128-130,184` | Fold the window into the earlier candidate | `beta-release-files`, since `bump` changes there |
| `:205-217,289-302,341-345` | Promotion moves `next` on two packages, and `latest` never moves | `beta-release-files` |
| `cairn-proving-setup/SKILL.md:96-98` | Checks only the engine after a snapshot | `beta-checks` |

## 6. The release files that wait for Geoff

`docs/STATUS.md:44` says a change to `.github/**` or `scripts/release/**` goes in the pull request as exact text under `## Before merge`. Pull request #568 is the precedent: the session committed the files on its branch, ran the tests, the gate, CI, and the review on them, quoted their full diff in a `<details>` block under `## Before merge`, and marked the pull request ready. The heading makes it wait (`building-from-specs` "The deviation rule"). So the tests prove the real files, and Geoff reads the exact text before anything merges.

| File | Today | After |
| --- | --- | --- |
| `bump.mjs:76-82` | Refuses a window above any heading of the same core | Allows it when both are betas |
| `bump.mjs:110`, `withdraw.mjs:104`, `notes.mjs:44` | With the option absent, `indexOf` gives -1, so the first argument is skipped and the version reads as empty (#368) | Skips the next argument only when the option is present |
| `status.mjs:67` | A prerelease is expected on `next` | A `-beta.N` is expected on `next` and `latest` |
| `verify.mjs:176,191-196` | Checks one tag | `--tag next` on a beta also checks `latest` |
| `withdraw.mjs:88-94` | Prints the commands that put `next` back | For a beta, also those for `latest`. With no `--promote-run` while `latest` still serves the version, `Next:` says so and names the option |
| `packages.mjs` | A comment says `check-stable-source.mjs` keeps its own list | The comment goes |
| `publish.yml:15-17,33,197-202,370-412` | Promotion adds `next` on three packages | For `-beta.N`, `next` then `latest` on three packages. Any other prerelease moves `next` only |

The `bump` change matters at the second beta and the `publish.yml` change at the first promotion, so this merge has to come before the first beta is promoted. It blocks no cut.

"Never backward": before it moves anything, the promote step reads `latest` on each package. If one can't be read, or is higher than the beta by SemVer, it stops and moves nothing. An equal version is allowed, so dispatching the same version again finishes a move that stopped halfway. `sort -V` orders prereleases wrongly, so the comparison is a few lines of `node -e`, and Node is set up in that job.

The npm tags on 2027-01-02:

| Package | `latest` | `next` | `gate` |
| --- | --- | --- | --- |
| `@glw907/cairn-cms`, `@glw907/cairn-cms-dev` | 0.98.0 | 0.99.0-rc.4 | 0.99.0-dev.5 |
| `create-cairn-site` | 0.99.0-rc.4 | none | 0.99.0-dev.5 |

`1.0.0-beta.1` is higher than each `latest`. `withdraw` must accept an earlier state with no `next`, which it does today.

**Inferred:** that npm lets the trusted publisher move `latest`. It moves `next` today with the same command and the same credential, and `npm@11.21.1` is pinned in that job. The first beta promotion proves it. If npm refuses, `status` reports the missing tag, and the releasing skill's existing fallback applies: Geoff runs the `npm dist-tag add` lines himself.

`scripts/release/release-cut-guard.mjs` already refuses any version with a hyphen that lacks `--prerelease`, so the hooks stay as they are.

The promote script runs in `workflow-yaml.test.ts:549-610` under bash with a stub `npm`, which logs each call. The stub needs to answer `view <pkg> dist-tags.latest`.

## 7. What the dependency survey covers

| Place | Size |
| --- | --- |
| Root `package.json` | 41 dependencies, 37 development, 7 peer |
| `examples/showcase/package.json` | 3 and 22 |
| `packages/cairn-cms-dev` | 1 development, 2 peer |
| `packages/create-cairn-site` | none |
| `DEV_DEPENDENCIES`, `src/lib/scaffold/owner.ts:413-433` | 19 |
| Workflow actions | 33 `uses:` lines over 5 actions: 17 pinned to a commit, 16 to a `v7` tag |
| `npm@11.21.1` | `publish.yml:233,281,322,390` |

On 2027-01-02, `npm outdated --workspaces --include-workspace-root` printed 34 packages at the root, and 16 in the showcase. Five have a newer major: `typescript` 7, `devalue` 6, `@types/node` 26, `@sveltejs/package` 4, and `@rodrigodagostino/svelte-sortable-list` 3. Geoff already holds the first two (#334 and `tsgo.yml`) and the Node 24 floor (#333). The main checkout's installed packages are behind the lockfile, so the task measures in its own worktree, after `npm ci`.

The record follows `docs/internal/record/2026-12-17-dependency-sweep.md`. `standards:dependency-upgrade` says to extend an earlier record of the same window. That record covers only the move to `cf`, so this one is a new file.

If the registry or a release page can't be reached, the task doesn't write from memory. It lists what it couldn't read, leaves those items unmet, and ends as a draft. The registry answered from this machine on 2027-01-02.

## 8. No changelog line

`claude-show-merge` `check_current` (lines 1290 to 1313) sends a pull request back when `main` has changed any path that it changes, and waits for Geoff after two. Nearly every `site-features` task writes `CHANGELOG.md` and `MIGRATION-NOTES.md`.

Does a gate fail when a change has no changelog line? The search:

```sh
grep -rnE "CHANGELOG|MIGRATION-NOTES" scripts/checks/*.mjs scripts/build/*.mjs scripts/gate .github package.json .claude/hooks .claude/settings.json scripts/checks/gate-table.json
```

Every hit checks the text that is there: its grammar, links, symbols, version, or packaging. None compares a change with the changelog. `check:docs-gate` is a group of the same checks. So nothing fails, and only a reviewer who reads `cairn-build`'s close checklist would ask, which is why the spec states the exception. The checklist has a precedent: a harness-only fix after the final candidate "records itself in its pull request".

The owed lines go in `docs/internal/record/2027-01-02-beta-cleanup-changelog-lines.md`, as the exact text for each file, each with `Consumers must: nothing.` The release round's first task copies them in. `beta-checks`, `beta-release-files`, and `dependency-survey` change nothing that a site installs, so they owe none.

## 9. Running beside `site-features`

That spec's "Launch" says "Nothing here runs beside it, because it changes the same command, schema, plugin, and docs files". No script reads that sentence. A tick reads the `Status:` line, sessions, pull requests, `Parent:` and `Hold:` lines, the launch checks, and usage (`chains.md` "A tick", `claude-task-launch`). So its tick neither stops nor refuses. Its chain session is a model that can read the sentence and object, so two records carry Geoff's words: the text in `shared-capacity.md`, which each tick reads, and an `Amended:` header line in the `site-features` spec. No open pull request changes that spec, so the push sends nothing back.

Shared files, from that spec's `Files:` lines:

| `site-features` task | Lists | What it changes there | Handling |
| --- | --- | --- | --- |
| `tag-filter-gone` | `scripts/**` | One line of `scripts/checks/gate-table.json`, and what its search finds | No merge here that changes `scripts/` while it is unmerged and has a session |
| `features-fix` | `src/**` | Whatever its proof run finds | The same, for `src/`. It is the last task but one, so the fixes here should be in by then |
| `features-close` | `.github/workflows/design.yml` | One line | None. `beta-release-files` changes only `publish.yml` |
| Every feature task | `docs/**`, `src/tests/**` | New pages and tests | The shared-file rule |

None lists `.claude/skills/cairn-releasing`, `.claude/skills/cairn-proving-setup`, or `publish.yml`. Several change `src/lib/scaffold/**`, so the survey only reads `owner.ts`.

Live state: `site-features` has one task session working (`feature-list`) and one open pull request (#577, which waits for Geoff). It changes only that round's research file. Another project's chain has two task sessions working. That leaves one of the four lanes.

## 10. Minutes, spend, and denials

`task-report` over 2026-12-15 to 2027-01-02, cairn-cms: 154 tasks planned at a median of 75 minutes. The actual median was 55, and the 90th percentile 117. Actual over planned was 0.8 at the median and 1.6 at the 90th percentile.

| Task | Like tasks, planned and actual | Minutes |
| --- | --- | --- |
| `saves-at-head` | #545, the same fix on two handlers: 75 and 45 | 80 |
| `usage-by-access` | #551: 85 and 74. #554: 85 and 61 | 90 |
| `beta-checks` | Smaller than #568, and one script with its tests | 60 |
| `beta-release-files` | #568, release scripts and `publish.yml`: 70 and 282, which includes its wait for Geoff | 75 |
| `dependency-survey` | No like task with a score. The size is in section 7. **Inferred** | 85 |

That is 390 minutes. At the rate `beta-fixes` used (455 minutes for about 14 percent), it is about 12 percent of a week. Such figures have run high. `claude -p "/usage"` read 18 percent for all models when the round was designed, and 20 percent, with Fable at 2 percent, when this was written.

The denials log for the last 30 days, read for each kind of command here: no gate, `vitest`, `npm view`, `npm outdated`, or `node scripts/...` command was refused. `git restore` of `src/lib` was refused twice in a worktree, so a revert proof edits the file back by hand. An edit of a pull request's score, `gh pr merge`, and `kill` were refused, and no task needs them.

## 11. Backlog verdicts

| Item | Verdict |
| --- | --- |
| #918, #919, #920 | Folded in |
| #931, #932 | Folded in |
| #368, which absorbed #425 | Folded in, and widened to `withdraw.mjs` and `notes.mjs` |
| #696 `MediaReplaceDialog.svelte` | Keep. An upload race, not a list |
| #701 `ConceptList.svelte`, #704 `nav-routes.ts` | Keep. `usage-by-access` changes no markup in the first, and `saves-at-head` changes no load in the second |
| #950 `cairn-proving-setup`, #649 `scripts/checks/`, #597 `workflow-yaml.test.ts` | Keep. Each is a separate change |
| #697 | Keep. Shared test fixtures, in a file no task changes |
| #921, #855, #857, #858, #290, #549, #168 | Keep for the release round |
| #922, #923, #924 | Keep, unplaced |

`check-backlog --due` printed items 31 to 50 days old, so a full sweep is due.

## 12. Labels

| Mechanism | Label | Source |
| --- | --- | --- |
| Reading a file at a commit id | Proven here | Entry delete and rename, `c5283938d` |
| GitHub answering a read by branch name with an older copy | Inferred | #918, never reproduced |
| Counting a closed draft without naming it | Proven here | `closedDeleteRefusal` and its tests |
| Exact text under `## Before merge` | Proven here | Pull request #568 |
| A beta on `latest` | Ruled | `beta-terms`, Geoff, 2026-12-28 |
| `npm dist-tag add` through the trusted publisher | `next` proven here, `latest` inferred | The promote job |
| SemVer order of prereleases | Documented | <https://semver.org/#spec-item-11> |

## 13. The goal commands on `main`

Run on 2027-01-02 in the main checkout at `dab860a68`. No file these read differs at `8a64d8fd2`, except `CHANGELOG.md`, covered in section 5.

| Command | Printed |
| --- | --- |
| A search of `src/tests/**` for each new test title | 0 files for every one |
| The same for "moves every package to next, engine first, and touches no latest" | 1, in `workflow-yaml.test.ts` |
| A search for each test file the tables name | Each exists |
| `grep -rn 'head ?? undefined' src/lib \| wc -l` | 4 |
| Command R on the dictionary, media delete, and media ingest files | 1, 8, 1 |
| `grep -c 'without naming' docs/editors/manage-the-media-library.md` | 0 |
| `npm run check:version` | `check-version: minor`, `OK`, exit 0 |
| `grep -c 'release/packages.mjs' scripts/checks/check-stable-source.mjs` | 0 |
| The `both packages` search of the releasing skill | 4 (lines 55, 67, 185, 226) |
| `release-size: major`, `top-up`, and `never moves to a candidate` in the same file | 0, 0, 1 |
| `grep -c 'create-cairn-site@gate' .claude/skills/cairn-proving-setup/SKILL.md` | 0 |
| `node scripts/release/notes.mjs 0.99.0-rc.4` | `notes: CHANGELOG.md has no "## " section`, exit 1 |
| `node scripts/release/withdraw.mjs 9.9.9-beta.1` | `withdraw: "" is not a prerelease candidate`, exit 1 |
| `gh run list --workflow publish.yml --branch beta-release-files --json databaseId --jq length` | 0 |
| Command P, against the 2026-12-17 record | 26 missing at the root, 11 in the showcase |
| The survey's heading search, against the same record | 3 |
| The five commands of "Checks" | Exit 0 |

The two record files don't exist, so their searches print "No such file". The withdrawal script only reads the registry and prints commands, so its probe moves nothing once it is fixed. The rows that need a branch or a pull request (Gate, Left alone, Review, Body, CI, and the quoted diff) can't run yet.

## 14. What `claude-chain-stops` prints

`claude-chain-stops <the draft spec> --repo glw907/cairn-cms`, exit 0:

```text
beta-release-files: Ask, then nothing
```
