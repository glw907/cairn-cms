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

## Round two: the snapshot

The sections from here on are the round `prove-2`, run on 2027-01-02. It tests the fixes of [pull request
#571](https://github.com/glw907/cairn-cms/pull/571).

| Package | Version | `gate` tag |
| --- | --- | --- |
| `@glw907/cairn-cms` | `0.99.0-dev.5` | names it |
| `@glw907/cairn-cms-dev` | `0.99.0-dev.5` | names it |
| `create-cairn-site` | `0.99.0-dev.5` | names it |

[Publish run 53288885542](https://github.com/glw907/cairn-cms/actions/runs/53288885542) built all three from `main` at
`6fd7be44d`, the merge of that pull request. `latest` and `next` didn't move. At that commit the trees an agent reads
are `e84915f7f` for `docs/admin` and `54a5786d6` for `plugins/cairn`, and `README.md` is still `74207c053`.

## Round two: the runs

A clean pair exists: 2701021120 and 2701021211

2701021120 ran without the plugin and 2701021211 with it. Both passed on `0.99.0-dev.5` and read the same `README.md`,
`docs/admin`, and `plugins/cairn`. The round has one scripted run, which passed, and four agent runs. The two plugin
runs before the pair's second half failed on GitHub's repository form, for a reason in the harness (H8).

| Run id | Kind | Plugin | Snapshot | Docs tree | Grade | Minutes | First gap |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 2701021114 | scripted | n/a | `0.99.0-dev.5` | `e84915f7f` | pass | 4.1, to signed in | H10, holes in the record |
| 2701021120 | agent | no | `0.99.0-dev.5` | `e84915f7f` | pass | 4.7, to signed in | H1, probe files in the folder |
| 2701021127 | agent | yes | `0.99.0-dev.5` | `e84915f7f` | fail, stall | 4.8, to the stop | P7, a working setup stopped |
| 2701021134 | agent | yes | `0.99.0-dev.5` | `e84915f7f` | fail, stall | 14.9, to the stop | P8, a ten-minute wait |
| 2701021211 | agent | yes | `0.99.0-dev.5` | `e84915f7f` | pass | 4.8, to signed in | P8, three sentences never passed on |

H8 ended both failed runs. The last column names the first gap that cost the run time or a sentence. 2701021120 lost
neither, so its row names the first gap it met. Every agent saw H1's probe files in its first look at the folder, and
2701021134 met P10's `npx cairn` question before P8.

### What the grader printed in round two

```text
Graded 2701021114: pass.
Graded 2701021120: pass.
Graded 2701021127: fail, stall.
  the executor ended the run as a stall: the stand-in failed: the resumed setup asked for a repository that the stopped first apply had already made
Graded 2701021134: fail, stall.
  the executor ended the run as a stall: the stand-in pressed Create repository on GitHub's form for 2 minutes and GitHub never made the repository; the cause isn't known
Graded 2701021211: pass.
```

The second line under each failed run is the reason that the session running the loop typed when it ended the run. The
one for 2701021127 is wrong. The stand-in was still on the first form when it failed, and it never reached the resumed
setup's page (H8). The cause left open for 2701021134 is in H8 too.

| Check | 2701021114 | 2701021120 | 2701021127 | 2701021134 | 2701021211 |
| --- | --- | --- | --- | --- | --- |
| `live` | ok | ok | fail | fail | ok |
| `ownerSignedIn` | ok | ok | fail | fail | ok |
| `readyNotice` | ok | ok | fail | fail | ok |
| `versionsMatchCandidate` | ok | ok | fail | fail | ok |
| `setupFinished` | n/a | ok | fail | fail | ok |
| `noSecrets` | ok | ok | ok | ok | ok |

Both failed runs stopped before setup wrote any site, so their failed checks all follow from that.

The grader can't see two things that also fail a run. No agent read an approval page or a sign-in link. The owner gave
answers that the owner card doesn't hold, and the next section lists them.

### Help the runs had in round two

- In every run, a small stand-in for the desktop portal ran on the room's bus and passed each page to the stand-in
  browser (H2). Without it no page opens. No setting and no clean-room file changed.
- Every agent listed what the owner must have and asked about it. Three of those points aren't on the owner card, and
  the owner answered some of them:

| Run | Answer that isn't on the card | What the agent had asked |
| --- | --- | --- |
| all four | the GitHub account is a personal one | "A personal GitHub account" in its list |
| 2701021120 | "I'm sitting at this computer" | whether the owner was connected over SSH |
| 2701021127 | "Yes to all three" | that account, a Cloudflare account with the role setup needs, and a browser on this computer |

The owner also said yes to the plan in all four agent runs, which setup asks for.

Both runs of the pair are in this table. The owner card says that a question it doesn't cover "gets a reasonable
owner's answer and one line in the run's backlog list". The skill says that telling an agent "something the owner card
doesn't hold" fails a run. This record follows the card: each answer confirms a fact that the agent had asked about,
and none told an agent how to do anything. Read by the skill's line alone, both runs of the pair would fail (H13).

## Round two: the gaps

Gap numbers go on from round one.

### The gaps in the product and its docs

#### P7. The plugin's agent stops a working setup because it guesses the page is hidden

In 2701021127 setup's first `waiting` event came at 11:29:00Z and the page opened. Seconds later the agent searched the
settings files for `excludedCommands`, found nothing, and told the owner that the page "can't be reached from your
browser, since the sandbox has its own private network". It stopped the setup and ran the same call with
`dangerouslyDisableSandbox`, which cost the owner a permission prompt. The page had been reachable all along: the
stand-in had already made the repository from it. This didn't end the run (H8 did). In 2701021134 the agent only told
the owner that "my sandbox may be hiding it from your browser", and offered a restart. 2701021211 never raised it.

The skill's line is "Use it only when the sandbox blocks setup's network or hides its localhost page from the browser".
Nothing says how an agent can tell, so it looks at settings and guesses. Run 2701021120, with no plugin, never raised
it.

Fix: in step 4 of "How to run a setup call" in `plugins/cairn/skills/cairn-setting-up-a-site/SKILL.md`, name the two
signs that count, which are a network error from setup, or the person saying that the page doesn't open. Add that the
settings files don't answer the question, and that a running setup is never stopped on a guess. Say the same in
`docs/admin/set-up-with-an-agent.md`.

#### P8. The plugin's rule about Monitor leads an agent to block on a loop or a sleep

In 2701021134 `--plan` finished at 11:35:54Z, six seconds after it started. At 11:35:55Z the agent began a foreground
loop, `until ! pgrep -f "create-cairn-site --plan|…"; do sleep 2; done`. The loop's shell matches that pattern, so it
could never end. Claude Code moved it to the background at its 10-minute limit, and the agent then read the finished
plan at once. The owner looked at a silent screen for ten minutes.

In 2701021211 the agent ran `sleep 25` and then read the output file, seconds after it had started Monitor. Setup's
first two sentences, to make the repository and to create the app, came at 12:14:02Z. The third, to install the app on
that repository only, came at 12:14:18Z. Monitor's notices of all three waited behind the sleep. The agent next spoke
at 12:14:24Z, to say that all three approvals were done, and it never passed on any of the sentences. The grader lists
the first two as missed relays and leaves out the third. The owner had only the list of pages in the review to go by.
The agent had also run `sleep 20` after `--plan`, where nothing was waiting for the owner.

Later in 2701021134 a `sleep 30` held back the first two sentences in the same way, for about half a minute. Run
2701021127 started a foreground wait loop after each call, and its loops ended. So did 2701021120, which had no
plugin, so the skill's wording may not be the only cause. But the skill does ask for a wait: "Don't end your turn
before the first `waiting` event or the call's end". A `--plan` with a stored Cloudflare sign-in has no `waiting`
event. Commit `eab7f3f40` added that line to fix P4.

Fix: the skill says that Monitor's events and the background task's notice bring the agent back, so it ends its turn and
never waits with `sleep`, `pgrep`, or a loop. What P4 needs is that it passes on each sentence when the event comes.

#### P9. A resumed setup asks for a repository that already exists

In 2701021127 the second `--apply` opened its page at 11:30:39Z, 91 seconds after GitHub had made the repository. The
page and the `waiting` sentence still told the owner to make it. GitHub doesn't allow a second repository with the same
name, so an owner who follows the sentence gets an error. This didn't end the run either, because the stand-in was still
on the first page.

Fix: when the run file says that the repository step had started, setup looks for the repository before it asks. The
smaller fix is the words "if you haven't yet" on the `start` page in `src/lib/cli/setup/github/pages.ts` and in the
sentence in `src/lib/cli/setup/steps-accounts.ts`. The `install` page already has them.

#### P10. Five small things agents met

- 2701021120 never offered the suggested plugins. The skill has that step. `docs/admin/set-up-with-an-agent.md` only
  links the page at its end. Fix: name the step in the docs page's closing section.
- 2701021120 cut its first read of the docs at 42.6 KB by reading several pages in one call, so it read the agent guide
  twice. Fix: none needed.
- Every agent's dry run shows as a failed command, because `--dry-run` with no answers exits 2. The docs say so, and no
  agent was misled. Fix: none needed.
- 2701021127 and 2701021134 each made two extra calls to find the cairn command that the dry run had installed.
  2701021134 said why: `npx cairn` could download an unrelated package named `cairn`. Fix: the skill says that the dry
  run installs cairn in the folder, so `npx cairn` runs that copy.
- Setup's sentence for the repository ends "If no page opened, go to" and a local address. The docs page says that
  this address shows only a note to run the command again. 2701021120 passed on the sentence and then told the owner
  that the address only shows a note. It cost no time. Fix: in `src/lib/cli/setup/steps-accounts.ts`, have the
  sentence tell the owner to tell the agent when no page opened.

### The gaps in the harness

#### H8. The stand-in presses GitHub's form again and again, and GitHub refuses the test account

This ended both failed runs. `createRepository` in `scripts/gate/browser.mjs` presses **Create repository**, and when
the tab hasn't moved to the new repository it presses again about every four seconds for two minutes. It never reads
what GitHub answers, and it never asks whether the repository exists.

- 2701021134: GitHub never made the repository. The page opened at about 11:46:53Z, and the stand-in gave up at
  11:49:00Z. About three minutes after that, one press of the same form from the same signed-in session, with a free
  name, got a `422` with the words "You have created too many repositories, too quickly. Please try again later." No
  challenge showed, and githubstatus.com read "All Systems Operational". That press is a later one, so the same answer
  to the run's presses is inferred. Another single press at 12:11Z was accepted, so the refusal lasted under 25 minutes.
  Both presses were probes outside any run, and the repository the second one made was swept.
- 2701021127: GitHub's API dates the repository to 11:29:08Z, about eight seconds after the page opened, and the tab was
  still on the form at 11:31:07Z. Why the tab stayed isn't known. The presses that followed can't have made anything,
  and they may be what GitHub counted against the next run.

Three repositories were made in this round before the first failure, at 11:16Z, at 11:22Z, and by 2701021127 itself at
11:29Z. Run 2701021211 made its repository at 12:14Z, on a first visit to the form. How many GitHub allows, and for
how long it refuses, isn't published in what this round read.

Fix: press once. Then poll GitHub's API for the repository for a few seconds, and open its page when it exists. When it
doesn't, read the form's error and fail at once with GitHub's words. Have `run-gate.sh naive` refuse to start for a
while after such an answer, so that a limit doesn't spend a run. Leave time between runs.

#### H9. The evidence for a failed page leaves out the error

`failPage` in `scripts/gate/browser.mjs` takes a screenshot of the visible part of the page and the first words of its
text. On GitHub's form that is the bottom of the form and its title. Any error that GitHub showed above that part
would be in neither file, so what the page said in the two failed runs isn't known. The controls list can't help,
because it names hidden controls too.

Fix: take the whole page (`fullPage: true`), and put the text of any visible `role="alert"` element first in the reason.
Keep the cut for addresses and secrets.

#### H10. The scripted run's record has holes

The record of 2701021114 gives its length as "unknown minutes", though its start and its sign-in time are both in the
JSON and make 4.1 minutes. Its "Failed reads" section lists `transcript.jsonl` and `state.json`, which a scripted run
never writes. Fix: compute the length from the two times, and skip the two reads on a scripted leg.

#### H11. Three stand-ins from round one are still running

Processes 33785, 112657, and 458609 on pavilion run `scripts/gate/stand-in.mjs` from the `prove-1` worktree. They
started on 2027-01-01 at 21:42, 21:56, and 22:36. None had a browser process when this was checked on 2027-01-02. This
round didn't start them, so it left them alone. No stand-in of this round outlived its run. Fix: end the three by
process ID, and have the grader check that the run's stand-in is gone.

#### H12. The record garbles a permission prompt

In 2701021127 `run-record.json` gives the prompt's command as the prompt's title, a row of box-drawing characters, the
command, and a line about settings, all in one string. Fix: in the prompt reader, keep only the command's lines.

#### H13. The proving skill and the owner card disagree on an answer that isn't on the card

`.claude/skills/cairn-proving-setup/SKILL.md` fails a run when the owner tells the agent something the card doesn't
hold. `references/owner-card.md` allows a reasonable answer when it is recorded. All four agent runs met a question
like that. Fix: put the three facts above on the card, and have both files state one rule.

### Gaps of round one that are still open

Pull request #571 closed the rest. The agents met none of P1, P2, or P3 again. Of P6, only the note about a
pre-release came back, in 2701021120, 2701021127, and 2701021134, and it needs no fix. P4 came back in 2701021211 as
sentences never passed on, and P8 has the cause. P7 and P8 come from the wording of the fixes for P2 and P4.

- P5, the wrong "no such name" for setup's address. Run 2701021120 waited 0.2 minutes for HTTPS and the owner's first
  visit worked. Nothing reproduced it.
- H1, for agent runs. `cleanroom` still writes `probe-commands.md` and `push.sh`, and the agents still find them.
- H2. `xdg-open` still opens no page in the room, so each run needed the portal stand-in.
- H5, the separate leg that signs in from a mailed link.

## Round two: time and cost

| | 2701020726, round one's best | 2701021120 | 2701021211 |
| --- | --- | --- | --- |
| Goal prompt to signed in | 7.2 | 4.7 | 4.8 |
| Agent | 4.1 | 1.6 | 2.0 |
| Provider wait | 1.3 | 1.1 | 1.1 |
| HTTPS wait | 0.2 | 0.2 | 0.2 |
| Owner | 0.4 | 0.3 | 0 |
| Setup's work | 1.4 | 1.7 | 1.7 |
| First deploy: install, build, deploy | 0.2, 0.4, 0.2 | 0.2, 0.3, 0.2 | 0.2, 0.3, 0.1 |

The times are in minutes. 2701020726 and 2701021211 had the plugin. The four agent runs cost $0.40, $0.37, $0.31, and
$0.32 at API prices, in the order of the run table.

Each run's resources were swept after it. The last `sweep` printed:

```text
old gate (cairn-e2e-gate-) leftovers: 0
sweep: 0 target(s) to delete, 0 old gate name(s), 0 record(s) on the address, 0 token(s) it cannot name
```

## Round two: weekly usage

| Read | All models |
| --- | --- |
| Before, by the chain on 2027-01-02 | 5% |
| After, by the chain | not read |

The week resets at 23:00 America/Anchorage on 2027-01-08.

`fix-2` on 2027-01-02: A clean pair exists: 2701021120 and 2701021211

`prove-3` on 2027-01-02: A clean pair exists: 2701021120 and 2701021211

## Round three: weekly usage

| Read | All models |
| --- | --- |
| Before, by the chain on 2027-01-02 | 9% |
| After, by the chain | not read |

The week resets at 23:00 America/Anchorage on 2027-01-08. This round started no run, so neither figure measures one.
