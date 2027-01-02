# The release gate harness

The tools that prove a cairn release the way an owner meets it: a credential smoke, a sweep that
cleans up what a proving run left, a mailbox reader, and the browser half a stand-in drives. Nothing
here ships in a package.

## Run it

```sh
bash scripts/gate/run-gate.sh --smoke
bash scripts/gate/run-gate.sh sweep
bash scripts/gate/run-gate.sh sweep --check-scopes
bash scripts/gate/run-gate.sh sweep --apply
bash scripts/gate/run-gate.sh probe
bash scripts/gate/run-gate.sh naive --round <name> [--plugin] [--headed]
bash scripts/gate/run-gate.sh scripted [--cairn-bin <path>]
bash scripts/gate/run-gate.sh grade <run dir> [--end budget | --end stall [--reason "<text>"]]
bash scripts/gate/run-gate.sh shell <name> [-c <command>]
```

`run-gate.sh` is the one entry. It sources `~/.local/secrets`, makes a run directory
`~/.local/state/cairn-gate/runs/<timestamp>` with mode 0700 (never in the worktree), and starts
`gate.mjs` under an environment built from an allowlist, not from the calling shell. It never
prints a value. The allowlist names the cleanroom token `CF_WS_CAIRN_CLEANROOM_TOKEN`,
`STALWART_PASSWORD_CAIRN_GATE`, the `GITHUB_TEST_*` names, the `GATE_*` names, and the display and
session-bus names a headed browser needs. `--headed` opens the browser window the sweep uses for
the Apps.

### Output, the lock, and the exit file

The first line the run prints is `run dir: <path>`. One run goes at a time: `run-gate.sh` holds a
`flock` on `~/.local/state/cairn-gate/lock` and writes `<pid> <run dir>` to `lock.holder`. A second
run refuses at once, names that line, and says whether the holder's process is alive. The lock
dies with the script, so a killed run frees it even if a child lives on. When the run ends,
however it ends, the script writes its final status to `<run dir>/exit`. Read that file to learn
how a backgrounded run finished.

## The runs

`probe`, `naive`, and `scripted` start a run in the clean room and return at once, printing the run
id, the tmux session, and the run directory. Watch with a Monitor, never `run_in_background`. The
run id is `YYMMDDHHMM` in UTC, so the owner card's site name is `Cairn gate <run id>`, and setup's
derived names follow: the repository, the Worker, and the GitHub App `cairn-gate-<run id>`, the
database with `-auth`, and the bucket with `-media`. A run id whose directory exists is refused.

`naive` starts an agent run. It runs `cleanroom init <run id>`, writes `harness.json` beside the run
(the leg, the commit this checkout is at, the engine and launcher versions the `gate` dist-tag
resolves to, and the harness's start time), starts the stand-in in tmux session `cleanroom-<run
id>-stand-in`, and starts `cleanroom run` with the goal sentence, the setup token and the Claude
credential by name, `npm_config_tag=gate`, and the caps. The stand-in's names go through a 0600
hand-off file it sources and removes, so no value sits in argv; the Cloudflare token never reaches it.
`scripted` starts `scripted.mjs` as session `cleanroom-<run id>`. That driver makes an empty folder for
the site, starts the stand-in itself, and ends once the stand-in has signed in. `probe` runs `cleanroom init probe --fresh --discard` and `cleanroom probe probe` with the
generic command list. Neither `naive` nor `scripted` takes an EXIT teardown, since the run goes on
after they return.

`--round` names the round the run belongs to. The limit on a round matches the name exactly, so use
one spelling. `--plugin` installs the cairn plugin in the clean home before the agent starts. The
plugin comes from `main` on GitHub, so a plugin fix has to merge before the run that proves it. When the
install fails, no agent starts. `naive` adds a row to the clean room's `ledger.jsonl` with the run's
name, round, and engine version, its run directory under `runs/`, and `plugin` as true or false.

`scripted` sets up `gate.carin-test.org` in zone `carin-test.org` (`--host` and `--zone`), never the bare
domain: a record on the bare address or `www` is a standing stop, and the apex holds the mail records.
A fix to the engine package (the template, the scaffold's output) still needs an engine snapshot, since
the build resolves the engine from the registry.

### What refuses a start

`naive`, `scripted`, `probe`, and `sweep --apply` refuse, naming what they found, while a
`cleanroom-*` tmux session is live on either socket, a ledger row reads `running`, or a process of
the clean room's user is alive. The refusal prints `cleanroom stop <room>` for each room it found.
`naive` also refuses:

- while the sweep's dry run lists any target, any old-gate name, any address record, or any token it
  can't name (it never deletes);
- without `--round`;
- a sixth agent run in one round, and a sixteenth in all. The count reads the ledger, whatever a run
  cost. A probe, a scripted leg, and a start that never reached an agent don't count;
- when the stowed template's `sha256` differs from the last passing row in
  `/var/tmp/cleanroom/probes.jsonl`.

Each agent run also has two cutoffs, 60 minutes and 20 dollars at API prices. They end a run that is
lost, and nothing adds them up. `--conductor-transcript` is still accepted and ignored.

## The grader and the record

`grade <run dir>` writes `run-record.json` and `run-record.md` in the run directory from the
transcript, `stand-in.jsonl`, `state.json`, `harness.json`, the npx cache in the clean home, the site
folder's `.cairn/run.json`, the output files of the agent's background commands, the new repository's
`package.json` and first deploy's job steps, the mailbox, and the live site. It copies the JSON to
`~/.local/state/cairn-gate/proving/<run id>.json` and diffs each step against the last record there.
`cleanroom scan` then runs over both files, and a match rewrites the record without its content and
fails it. The home's keyrings are deleted last. `run-gate.sh grade` then ends the run's sessions with
`cleanroom stop <run id>`, on a pass and on a fail. When nothing could be graded (exit 2), it stops
nothing, because the run may still be going. A grade ends the run it reads, so grade a run only once it is over.
`cleanroom stop` ends every process of the clean room's user, so while another room is live, `grade`
ends only the graded run's tmux sessions and prints the stop to run later.

The grade first waits, up to 30 seconds, for the run's watcher (`cleanroom _watch <run id>`) to be
gone: the watcher records `exited` and only then ends the room's processes, so a read made inside
the room in between is killed. A watcher still alive at the limit is a failed read named `room
settled`. A grade with `--end` skips the wait, because a stalled room may still be live.

The run file and the background output are read through `cleanroom shell`, as the clean room's user,
because their directories are closed to every other user. The setup events come from the
transcript: from tool results, including the ones the agent read with its Read tool, which prints each
line behind a number and a tab, and from the Monitor tool's notifications. An event that only a background output file holds still counts for the timing.

A read that fails is a failed check, and the record lists each by name. The outcome is `pass`, or
`fail` with `cost`, `time`, `stall`, `page`, `budget`, or `other`; a version unlike the candidate's
is `other: wrong candidate`. A `page` failure quotes the reason the stand-in recorded, or the reason it was still retrying, and so does a
scripted leg's failure when nobody signed in. An agent run
whose setup never finished says so first, since its versions can be unread only because nothing was
published. The end-state checks each carry an evidence line: the site is live, the
owner is signed in, setup's notice that the site is ready is in the mailbox, the installed versions equal the candidate's,
setup finished (an agent run only), and no secret is in the transcript or the background output.

`--end stall` or `--end budget` records that the executor, the session running the proving loop,
ended the run. With `--end stall`, `--reason "<text>"` records why; the grader strips control
characters and newlines and keeps the first 200 characters. Without it the record says no reason
was recorded.

The deploy phases come from the first `deploy` workflow run's job steps: install is a step named for
`npm ci` or `npm install`, build is `npm run check` and `npm run build`, and deploy is the migration
and `cf deploy`. The HTTPS wait is the minutes of the `https` step in setup's events. A scripted leg
has no events, so its record says it doesn't measure that wait, and the check passes without it.
The goal-to-signed-in time ends at the owner's first signed-in admin page. With no sign-in, the record
gives the whole session's length and says so.
Provider waits are the `https` and `push` steps, and the agent's minutes are what remains of the
goal-to-signed-in time after setup's own steps. A missing source, phase, or HTTPS time fails the
timing check and the run as `other`. Permission prompts are read from the session log, and the
flailing notes (a command that failed three times, a doc read three times, a doc question put to the
owner, three prompts) are cues for the conductor, each with the lines read.

## The release rule

The release body's `## Gate` table has one row per leg, `naive`, `scripted`, and `owner`, each with
the cairn-cms commit, the engine version, the tool version, the verdict, and the run id.
`verdict.mjs` exits 0 only with one `pass` row per leg: `scripted` at the release's own commit, and
`naive` and `owner` at commits with no change under a rerun path up to it. It reads each diff through
`gh api repos/glw907/cairn-cms/compare/<row commit>...<release commit>` and fails closed on a compare
that lists 300 files or more. `node scripts/gate/record.mjs carry --version <v> --from <commit>
--to <commit>` copies the `naive` and `owner` rows forward only across a diff that touches none of
the rerun paths, which `RERUN_PATHS` in `record.mjs` names.

## The smoke

`--smoke` prints the host name and one verdict per check, never a value:

- the cleanroom token at `/accounts/<id>/tokens/verify`;
- one read per permission group, each failing by name: Workers Scripts, D1, Workers R2 Storage,
  Account Settings, Account API Tokens, Zone, DNS, Email Sending, and Workers Routes;
- the machine account's `GET /user` (login and the `repo` and `delete_repo` scopes);
- a TOTP code computes;
- the mailbox answers over JMAP, and no method returns an error.

It only reads. A failed check does not stop the rest, and the exit code is 1 when any failed. It
also writes the keys and types of the replies, never a value, to
`src/tests/unit/fixtures/gate-reply-shapes.json`, which the setup tool's fakes are checked against.

## The sweep

`sweep` lists what proving runs left, by anchored name and never a substring. `GATE_NAME` in
`sweep.mjs` matches a repository, Worker, database, or bucket named for a run id, and `APP_NAME`
matches its GitHub App. A custom domain is listed only when its `service` names a matched Worker.
`DEPLOY_TOKEN_NAME` matches the run's deploy token, `cairn-deploy-cairn-gate-<run id>`. `MAIL_HOST`
matches the mail subdomain `gate.carin-test.org`, or one whose label is a run's name, and
`MAIL_RECORD` matches the MX and TXT records on `_dmarc`, `cf-bounce`, and `cf-bounce._domainkey`
under that subdomain.

An account token that is neither a run's deploy token nor a permanent one is printed on a `TOKEN`
line and never deleted. The permanent names are `ws-cairn-cleanroom` and those in
`~/.local/state/cairn-gate/standing-tokens`, one per line. That list stays out of this public
repository.

| Mode | What it does |
|---|---|
| `sweep` | A dry run: prints the delete list, the retired gate's `cairn-e2e-gate-` names in a report section, and any address record (A, AAAA, or CNAME) left on `carin-test.org` or `www` that no listed domain explains. Deletes nothing. Exits 1 when a record or a token is named. |
| `sweep --apply` | Checks `tokens/verify`, then deletes in order: each repository (its queued and in-progress Actions runs cancelled first, so no deploy brings a Worker back), the deploy tokens, custom domains, Workers, databases, buckets (emptied first), mail subdomains, mail records, and Apps. It then reads the address records and the tokens again, and exits 1 when one is named or a delete failed. A target already gone is skipped, and each step is logged to `sweep.log` in the run directory. It first removes run folders over 30 days old, here and in the clean room, except one that a ledger row names for the engine version now on the `gate` dist-tag. |
| `sweep --check-scopes` | Removes probe leftovers, then creates and deletes one `cairn-gate-probe-<time>` resource per family (Worker, custom domain, D1, R2, repository), reads one endpoint per other group, checks that the cleanroom token's own policies hold Account API Tokens Write, and checks the Apps family by the settings page listing Apps with sudo passing. A missing scope fails it naming the family. |

The only DNS records the sweep deletes are those mail records. Cloudflare removes most of them with the
subdomain and leaves the `_dmarc` one. It removes a custom domain's record with the domain. The
mail records of the bare `carin-test.org` are never candidates. Run `--check-scopes` after any token
change.

## The parts

| File | Role |
|---|---|
| `run-gate.sh` | The entry: secrets, run directory, allowlisted environment, and the `probe`, `naive`, `scripted`, `grade`, and `shell` forms. |
| `grade.mjs` | Reads a finished run and writes its record. |
| `gate.mjs` | The smoke, the browser session, and the command line. |
| `sweep.mjs` | Lists, deletes, and probes, over the Cloudflare and GitHub APIs. |
| `mail.mjs` | Reads the gate mailbox over JMAP: setup's notice that the site is ready, or one request's sign-in message. A method error throws. |
| `browser.mjs` | Playwright: classifies each URL, clicks GitHub's pages, fails an unknown one through `failPage`, lists and deletes Apps, publishes through the admin. |
| `stand-in.mjs` | The person at the browser while `cairn new` runs: tails `urls.log`, follows setup's page through GitHub's three steps (the repository, the app, and the install on that repository alone), opens the sign-in link once and clears its query from the log, ends on a signed-in admin page, and writes `stand-in.jsonl`. A page it cannot clear in 2 minutes fails through `failPage`. |
| `totp.mjs` | RFC 6238 codes for the machine account's sign-in. |
| `fetch-check.mjs` | Polls a live URL for a marker, or proves a page stayed unchanged. |
| `resolve.mjs` | Reads the test domain's address from Cloudflare's API, because the network's DNS caches a negative answer. |
| `record.mjs` | Writes the `## Gate` table to the release body, or to a rehearsal file, and carries rows forward. |
| `verdict.mjs` | Reads that table and exits 0 only when each leg has one `pass` row at a commit that holds. |

## The browser

The browser uses the machine account's stored session (`~/.local/state/cairn-gate/github-session.json`,
mode 0600). A page it does not recognise is never held for a click. `failPage` fails at once: it
writes a screenshot (never of a sign-in page or an address carrying `token=` or `code=`) and a
controls file to the run directory, and throws a message naming the page by host and path with at
most 200 characters of its text.

## Resolving the test domain

This workstation's network answers every DNS query from a cache, whichever server the query names, and
keeps a negative answer for up to 30 minutes. A query for `gate.carin-test.org` before its record exists
therefore hides the live site. `resolve.mjs` asks Cloudflare's API for the record instead, with
`CF_WS_CAIRN_CLEANROOM_TOKEN`. A proxied record is reached at a Cloudflare edge address, which
`resolve.mjs` looks up under `cairn.pub`.

The gate's fetches (`gateFetch`) try the global `fetch` first and, on a network error, retry over TLS
pinned to that address, with the certificate still verified. Without the token, or when the API call
fails, they behave as before.

The stand-in never holds the token. Its browser starts with a host rule that maps the site's name to the
edge address, so it never asks the network for that name. If the name still can't be found, the stand-in
writes a `retrying` line with the reason to `stand-in.jsonl` at once and tries for 20 minutes.
