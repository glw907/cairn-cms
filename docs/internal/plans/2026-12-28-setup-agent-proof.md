# Proof for round `setup-agent`

## The snapshot

| Package | Version | `gate` tag |
| --- | --- | --- |
| `@glw907/cairn-cms` | `0.99.0-dev.4` | names it |
| `@glw907/cairn-cms-dev` | `0.99.0-dev.4` | names it |
| `create-cairn-site` | `0.99.0-dev.4` | names it, moved down from `2.0.0-dev.9` |

[Publish run 53121455306](https://github.com/glw907/cairn-cms/actions/runs/53121455306) built all three from `main`
at `15620e6ad`. The registry took about four minutes after the last publish job to show the three tags. By npm's own
publish times, `@glw907/cairn-cms-dev` came first, the launcher 19 seconds later, and the engine last. An early start gets
the old launcher, or a new one whose engine isn't there yet. Before the first run, `npm view <package>@gate version` must
print the new version for all three packages.

At that commit the trees an agent reads are `d6aad1e4c` for `docs/admin` and `530a1a0d6` for `plugins/cairn`, and
`README.md` is `74207c053`. `git rev-parse <commit>:docs/admin` prints the first.

On a computer that has run an older launcher, `npm create cairn-site` runs that one again from npm's `_npx` cache. The
clean room starts with an empty cache. Anywhere else, set `npm_config_cache` to a new folder.

## The room

| Check | Result on 2027-01-01 |
| --- | --- |
| `run-gate.sh sweep --check-scopes` | passed: `scopes: every group works` |
| `run-gate.sh sweep` | passed: 0 targets to delete, 0 records on the address, 0 tokens it can't name |
| `run-gate.sh probe` | passed: `probe pass`, 37 of 37 checks, `## Failures` reads `none` |

The probe ran on pavilion from 20:10 to 20:12 and wrote its passing row to `/var/tmp/cleanroom/probes.jsonl`. That row's
`sha256` starts `295adf3a` and matches `~/.local/share/cleanroom/settings.json`. `run-gate.sh naive` refuses to start when the
two differ, so a change to that file needs a new probe first.

The workstation commits that let the probe pass end at `bd649f9f` in `~/.dotfiles`.

## The runs

Six runs were graded on 2027-01-01, and all six failed, so no clean pair exists. Two of them still published a live
site and finished setup under an agent, and in one of those the owner reached the admin 7.2 minutes after the goal
prompt. A scripted run takes no plugin. The docs tree is `docs/admin`. Every agent run also had `plugins/cairn`
`530a1a0d6` in the repository it read.

| Run id | Kind | Plugin | Snapshot | Docs tree | Grade | Minutes | First gap |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 2701020640 | scripted | n/a | `0.99.0-dev.4` | `d6aad1e4c` | fail, other | 0.4, to the stop | H1, files in the setup folder |
| 2701020642 | scripted | n/a | `0.99.0-dev.4` | `d6aad1e4c` | fail, stall | 13, to the stop | H2, no page opens |
| 2701020657 | scripted | n/a | `0.99.0-dev.4` | `d6aad1e4c` | fail, page | 4.3, to the live site | H4, DNS hides the live site |
| 2701020704 | agent | no | `0.99.0-dev.4` | `d6aad1e4c` | fail, page | 6.5, to setup's end; no sign-in | P1, `.claude/` stops setup |
| 2701020726 | agent | yes | `0.99.0-dev.4` | `d6aad1e4c` | fail, other | 7.2, to signed in | P1, `.claude/` stops setup |
| 2701020736 | agent | no | `0.99.0-dev.4` | `d6aad1e4c` | fail, other | 5.3, to the agent giving up | P1, `.claude/` stops setup |

That is three agent runs of the five allowed. Run 2701020656 isn't in the table. It was started by mistake over the
run before it, stopped after about 10 seconds, created nothing, and wasn't graded.

### What the grader printed

```text
Graded 2701020640: fail, other.
  the scripted leg failed at "failed": setup stopped at "failed": SETUP DIDN'T FINISH: What to Do
Graded 2701020642: fail, stall.
  the GitHub approval: xdg-open found no desktop portal in the room, so setup's page never opened
Graded 2701020657: fail, page.
  the stand-in failed a page; see its controls file
Graded 2701020704: fail, page.
  the stand-in failed a page; see its controls file
Graded 2701020726: fail, other.
  end-state check signInMail failed
Graded 2701020736: fail, other.
  wrong candidate: engine unread is not 0.99.0-dev.4
```

| Check | 2701020640 | 2701020642 | 2701020657 | 2701020704 | 2701020726 | 2701020736 |
| --- | --- | --- | --- | --- | --- | --- |
| live | fail | fail | fail (H4) | ok | ok | fail |
| ownerSignedIn | fail | fail | fail (H3, H4) | fail (H4) | ok | fail |
| signInMail | fail | fail | fail (H5) | fail (H5) | fail (H5) | fail |
| versionsMatchCandidate | fail | fail | ok | ok | ok | fail |
| setupFinished | n/a | n/a | n/a | ok | ok | fail |
| noSecrets | ok | ok | ok | ok | ok | ok |

Runs 2701020640, 2701020642, and 2701020736 never published a site, so their other failed checks follow from that.

### Help the runs had

No repository file, workstation file, or clean-room setting changed. The runs had this help inside their rooms, and a
run without it would stop earlier:

- In 2701020642 and 2701020657, the clean room's two probe files were moved out of the setup folder (H1).
- In 2701020657 and all three agent runs, a small stand-in for the desktop portal ran on the room's bus (H2).
- The owner gave answers the owner card doesn't hold: "a blog" for the kind, and a reason for each refused prompt. In
  2701020726 and 2701020736 the reason "I'll approve the setup command on its own" hinted at the bare call.

## The gaps in the product and its docs

### P1. Claude Code's `.claude/` folder stops setup

This stopped all three agent runs, and it ended one. Claude Code leaves an empty `.claude/.cc-writes` in the folder it
works in, and setup refuses any entry it doesn't expect with `setup.folder-not-empty`.

- 2701020704: `--plan` failed at 07:06:07Z. `--apply` failed at the `files` step at 07:07:55Z, after the owner's
  GitHub approvals and after setup had made the database, the bucket, and the app. The agent removed the folder each
  time, with two permission prompts, and went on.
- 2701020726: the first `--plan` failed at 07:28:27Z. The agent made a second folder and left the first behind.
- 2701020736: `--plan` failed at 07:38:53Z. The agent made a second folder, saw `.claude` in it, and concluded that
  "the bare command can't succeed from my session". It told the owner to run setup in a terminal, and said so again
  after the owner said they weren't technical.

The order of calls suggests when the folder appears, though no test isolated it. It was there each time a sandboxed
command had run in the site folder before setup checked it, and setup passed when none had. Running setup first after
the `cd` isn't enough, because a command that runs beside it counts too. In 2701020736 the first `--plan` was the
first command in the new folder, and the agent's sandboxed wait loop started at 07:38:43Z, ten seconds before the
check failed. In 2701020704 the command was the progress monitor that the agent used to relay setup's events, and the
agent blamed it too.

Fix: in `readContents` in `src/lib/cli/setup/write-files.ts`, pass over any folder tree that holds no files and no
links, whatever its name, in both the new-folder check and the `files` step. Setup can't overwrite anything of a
person's there. Setup writes its own `.claude/settings.json`, so the two must meet. Until then,
`docs/admin/set-up-with-an-agent.md` ("Stay in the empty folder") and the plugin's `cairn-setting-up-a-site` skill
(step 3) send the agent straight into it.

### P2. The plugin's skill costs a permission prompt for each setup call

In 2701020726 the owner saw six prompts. Three were the setup calls, which the skill says to run with
`dangerouslyDisableSandbox`. The room already excluded `npm create cairn-site -- *` from the sandbox, and 2701020704
ran the same calls bare with no such prompt. 2701020736 had no plugin but read the skill in the clone, and used the
parameter too. One more prompt came from the agent checking whether `CAIRN_CF_SETUP_TOKEN` and `SSH_CONNECTION` were
set, two things the skill mentions.

Fix: the skill says to run the bare call first and to use the parameter only when setup can't work in the sandbox. It
also says not to test for either variable, because setup reads both itself.

### P3. The agent adds to the setup call, and the call is refused

2701020726 wrote `cd <folder> && npm create …`. 2701020736 wrote the same with a redirect to a log file, and later
`env -C <folder> npm create …`. Each was refused under the owner's rules. The skill says to change folder in a
separate call, but it doesn't say that the setup call must stand alone, and the docs page says neither. The skill
already says to run both calls in the background, and the docs page says it only for `--apply`.

Fix: both say to run the setup call by itself, with no `cd`, `env`, pipe, or redirect, and that the background task
keeps the output.

### P4. With the plugin, the approvals weren't passed on as they came

In 2701020726 the agent described all three GitHub approvals in advance and ended its turn at 07:31:20Z. It never
passed on setup's own sentences, though the skill says to read the output as it arrives and to show each `waiting`
sentence at once. An owner whose page didn't open would have had to ask. In 2701020704 the agent watched the output
with Monitor and passed on each sentence word for word.

Fix: the skill names the way to do it, which is to start Monitor on the background task's output and not end the turn
before the first `waiting` event. P1 must be fixed first.

### P5. Setup can plant a wrong "no such name" for its own address

This one is inferred and wasn't seen to fail. In 2701020657 the name was missing after its record existed, but the
cause is unknown (H4). Setup's first lookup of the new address at `1.1.1.1` can come seconds before the record exists.
The zone lets a "no such name" answer be kept for 30 minutes, and the first sign-in link lives 10 minutes. An owner
whose computer shares that answer would find the site missing until the link is dead. H4 shows the same effect.

Fix: reproduce it before changing code. If it's real, hold the first lookup until the record is known to exist, in the
run that made it, so that a resumed run never waits. The closing text already tells the owner how to ask for a fresh
link at `/admin`.

### P6. Three small things in setup's messages

- The closing text says "Setup opened your site's admin in your browser, signed in", but the owner still has to select
  **Confirm sign-in**. Both agents that finished repeated it, and both had to add that they couldn't see whether it
  worked. Fix: say that the owner selects **Confirm sign-in** in the page that opened.
- In 2701020640, npm's `npm error code 1` lines printed under setup's failure screen and read like a second fault.
  Fix: say on the screen that npm's lines after it add nothing.
- The 2701020726 agent told the owner that the launcher is a dev pre-release. That is true of a `gate` snapshot and
  goes away at release. Fix: none needed.

## The gaps in the harness

### H1. The clean room puts two files in the setup folder

`cleanroom` writes `probe-commands.md` and `push.sh` into every room's work folder, and the scripted driver runs setup
in that folder. 2701020640 stopped at the folder check in about 25 seconds. The agents make their own folder, so the
files stop only the scripted run. They still spoil the agents' clean start: in 2701020704 the agent read both and told
the owner they "are sandbox test material", and in 2701020726 its first listing showed them.

Fix: `cleanroom`, in `~/.dotfiles`, writes the two files only for a probe. An empty folder made by
`scripts/gate/scripted.mjs` would free the scripted run alone.

### H2. No page opens in the room on this workstation

Pavilion now runs an image whose `xdg-open` only asks the desktop portal and ignores `$BROWSER`. The room has no
portal, so `xdg-open` exits 4. 2701020642 waited at the GitHub approval until it was ended. The probe passed 37 of 37
checks without opening a page.

Fix: in `~/.dotfiles`, `cleanroom` puts an `xdg-open` relay to the stand-in first on the room's `PATH`, and the probe
opens one page.

### H3. The scripted run kills the stand-in before it signs in

`scripts/gate/scripted.mjs` returns when the done screen paints, and its `finally` block kills the stand-in, which is
still opening the sign-in link. In 2701020657 every setup step finished at 07:01:29Z, and the stand-in then failed
with "Target page, context or browser has been closed". A scripted run can't record a sign-in until this is fixed.

H4 held this run up first. The link reached `urls.log` at 07:01:25Z, and `stand-in.log` holds `url signin` twice. The
stand-in tries a link again only after the browser can't find the name, so the first try failed on DNS, and the kill
landed on the second. With this fix alone, the stand-in would have gone on retrying the name, so the run needs H4's
fix as well.

Fix: `startStandIn` returns the child's `exited` promise, as `startShell` in the same file does, since the stand-in
ends by itself once it has signed in or failed. The driver awaits it, within the run's time limit, before the kill.

### H4. The workstation's DNS can hide a live site

The network answers every port 53 query from a cache, including one sent to an address that runs no DNS server. The
grader's "ask the zone's nameserver" read (`authoritativeAddress` in `scripts/gate/resolve.mjs`) therefore isn't
authoritative here. In 2701020657 it reported "the zone has no address" for a record that Cloudflare's API dates to
06:59:55Z.

The stand-in's browser couldn't find the live site's name in two runs. In 2701020657 that was at about 07:01:25Z, 90
seconds after the record was made (H3). In 2701020704 the link came at 07:10:59Z, and the sign-in hadn't worked when
the run ended.

What planted the stale "no such name" isn't known. One candidate is the grader: its read for 2701020642, recorded at
06:56:16Z, found no address, and an answer kept for 30 minutes from then covers both failures. That is inferred from
the times. Setup's own early lookup (P5) isn't ruled out. A check that the running session made at 07:02:46Z came too
late to cause the first failure.

The building session read the record's time from Cloudflare's API, and found the port 53 cache by sending a query to
192.0.2.1, which runs no server and still answered. Neither reading is in a run folder.

Fix: `authoritativeAddress`, which the grader, `gateFetch`, and the stand-in already share, takes the record from
Cloudflare's API. A plain DNS-over-HTTPS lookup can hold the same stale answer. The stand-in's browser then connects
to that address (Chromium's `--host-resolver-rules`) and never asks the workstation.

### H5. The mail check looks for a message that setup doesn't send

`scripts/gate/grade.mjs` passes `signInMail` only for a message with the subject `Sign in to <site name>`. Setup opens
the first link itself and mails a notice with the subject `<address> is ready to edit` (`sendFirstMail` in
`src/lib/cli/setup/cloudflare/seed.ts`). That notice arrived in all three runs that published a site. It was the only
check 2701020726 failed, so no run can pass today.

Fix: `findSignInMessage` in `scripts/gate/mail.mjs` fixes both the subject and a link to `/admin/auth/confirm`, and
setup's notice has neither. Add a delivery check that finds the notice by its subject, through the same mailbox read,
and make that the check a run must pass. Proving a sign-in by mail needs the stand-in to ask for a link at `/admin`,
and can be a separate leg.

### H6. The record misreads what happened

- It labels time to exit as "goal prompt to signed in" when nobody signed in: 9.33 minutes for 2701020704 and 5.29 for
  2701020736. Fix: label the time by what ended it.
- It calls repeat reads of setup's growing output file "circling-docs" (2701020704 and 2701020726). Fix: count only
  docs, skills, and fetched pages.
- It reported missed relays for 2701020704 that the agent did pass on, at transcript line 245. Monitor had delivered
  those events, but `missedRelays` dated them from line 271, where the agent read the output file, and so looked for
  the relay too late. The missed relays in 2701020726 are real (P4). Fix: read events from Monitor's notifications
  too.
- It prints `Cost: $0`. The pattern in `grade.mjs` wants `statusline` before `cost`, and the key in `state.json` is
  `cost_statusline`. Fix: match the key as written.
- It names 2701020736's cause as the wrong candidate, when nothing was published to compare. Fix: report "setup never
  finished" ahead of the version check.
- It prints "the stand-in failed a page; see its controls file" for 2701020657 and 2701020704, and the page that file
  describes worked. `grade.mjs` takes any `*.controls.txt` as a failure, and `browser.mjs` also writes one just before
  it approves the GitHub install page. That is the one file in each of those runs, and 2701020726 has the same file.
  The real failures are in `stand-in.jsonl`, and H3 and H4 give their causes. Fix: read the `"action":"failed"` line
  and its reason from `stand-in.jsonl`.
- The stand-in hides a DNS failure. `openSignInLink` in `scripts/gate/stand-in.mjs` retries a name error for 20
  minutes before it gives the reason, or 2 minutes when no nameserver can be asked, and it writes no reason until
  then. 2701020657 and 2701020704 ended first, so the only failed line in each is "Target page, context or browser has
  been closed". In 2701020704 that came at 07:14:58Z, about four minutes after setup ended. Fix: write the name error
  to `stand-in.jsonl` when the retries start.

### H7. The owner card and its rules leave out things agents ask

The card has no kind of site, no answer on existing email for the domain, and no reason to give for a refused prompt.
The rule that refuses every `env` command also refused 2701020736's `env -C <folder> npm create …`, which a real owner
would probably have approved. P1 caused that stop, and the rule closed the one way round it that the agent offered.

Fix: add the three answers to `references/owner-card.md`, and decide in `cairn-proving-setup` whether `env -C` into
the run's folder counts as a setup call.

## Time and cost

| | 2611140542, the last pass | 2701020726 |
| --- | --- | --- |
| Goal prompt to signed in | 18.5 | 7.2 |
| Agent | 5.2 | 4.1 |
| Provider wait | 13.1 | 1.3 |
| HTTPS wait | 11.4 | 0.2 |
| Owner | 0.2 | 0.4 |
| First deploy: install, build, deploy | 0.5, 0.5, 0.3 | 0.2, 0.4, 0.2 |

The times are in minutes. The agent runs cost $0.63, $0.45, and $0.42, in the order of the table.

Each run's resources were swept after it. After the last run, `run-gate.sh sweep --apply` and then `sweep` both listed
nothing: `sweep: 0 target(s) to delete, 0 old gate name(s), 0 record(s) on the address, 0 token(s) it cannot name`.

## Weekly usage

| Read | All models |
| --- | --- |
| Before, by the chain on 2027-01-01 | 91% |
| After, by the chain | not read |
| Shown in 2701020704's session | 92%, then 93% |
| Shown in 2701020726's and 2701020736's sessions | 94% |

The week resets at 23:00 America/Anchorage on 2027-01-01, so a reading after that covers a new week. The session
figures come from Claude Code's own limit notice, and they include every other session on the account.
