#!/usr/bin/env bash
# The proving tools' one entry:
#   bash scripts/gate/run-gate.sh --smoke
#   bash scripts/gate/run-gate.sh sweep [--apply | --check-scopes] [--headed]
#   bash scripts/gate/run-gate.sh probe | scripted
#   bash scripts/gate/run-gate.sh naive --round <name> [--plugin] [--headed] [--conductor-transcript <path>]
#   bash scripts/gate/run-gate.sh grade <run dir> [--end budget | --end stall [--reason "<text>"]]
#   bash scripts/gate/run-gate.sh shell <name> [cleanroom shell options]
#
# Sources the workstation's secrets (the pattern CLAUDE.md names for a script), and starts the
# gate's node scripts under an environment built from an allowlist rather than from this shell. It
# never echoes a value.
#
# One run at a time: fd 9 holds a flock on the state dir's `lock`, and every child is started with
# `9>&-` so the lock dies with this script and no orphaned child keeps it. flock(1) cannot name a
# holder, so a held run writes `<pid> <run dir>` to `lock.holder` and a refusal prints that line.
# `--smoke` and `sweep` print `run dir: <path>` first and write their final status to
# `<run dir>/exit` last. `probe`, `naive`, and `scripted` start a run in the clean room and return
# at once, printing the run id, the tmux session, and the run directory; the lock for the run's
# length is the live `cleanroom-*` tmux session, which the next start refuses on.
#
# Test hooks: CLEANROOM_ROOT (default /var/tmp/cleanroom) names the clean room's directory, and
# CLEANROOM_PROBE_COMMANDS the probe's command list.
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if [ -f "$HOME/.local/secrets" ]; then
  set -a
  # shellcheck disable=SC1091
  . "$HOME/.local/secrets"
  set +a
fi

umask 077
state="$HOME/.local/state/cairn-gate"
cleanroom_root="${CLEANROOM_ROOT:-/var/tmp/cleanroom}"

# The names the harness reads. Values are carried by name and never printed.
allowed=()
while IFS= read -r name; do
  allowed+=("$name=${!name}")
done < <(compgen -e | grep -E '^(CF_WS_CAIRN_CLEANROOM_TOKEN|STALWART_PASSWORD_CAIRN_GATE|GITHUB_TEST_[A-Z_]+|GATE_[A-Z_]+)$' || true)
cairn_bin=""
# `--headed` when a naive run's stand-in opens a browser window.
headed=""
# Set when a naive run's agent gets the cairn plugin.
plugin=""
# Set when a sweep deletes.
apply=""

# The display and session-bus names the headed browser needs. Each is passed only
# when set, so a host without a display passes none.
session=()
for name in DISPLAY WAYLAND_DISPLAY XAUTHORITY XDG_RUNTIME_DIR DBUS_SESSION_BUS_ADDRESS; do
  if [ -n "${!name:-}" ]; then session+=("$name=${!name}"); fi
done

# A node script under the allowlisted environment, with the lock's fd closed.
run_node() {
  env -i \
    "${allowed[@]}" \
    "${session[@]}" \
    PATH="$PATH" \
    HOME="$HOME" \
    TERM="${TERM:-xterm-256color}" \
    LANG="${LANG:-C.UTF-8}" \
    ${run_dir:+GATE_RUN_DIR="$run_dir"} \
    node "$@" 9>&-
}

gate() {
  run_node "$here/gate.mjs" "$@"
}

# The clean room's tools run with a scrubbed environment too: they read their own credentials
# from the store, so none of this shell's names reach them.
scrubbed() {
  env -i PATH="$PATH" HOME="$HOME" TERM="${TERM:-xterm-256color}" LANG="${LANG:-C.UTF-8}" \
    ${XDG_RUNTIME_DIR:+XDG_RUNTIME_DIR="$XDG_RUNTIME_DIR"} \
    CLEANROOM_ROOT="$cleanroom_root" "$@" 9>&-
}

scripted_socket="$HOME/.local/state/cleanroom/tmux-scripted.sock"

# End one room's sessions. `cleanroom stop` also ends every process of the clean room's user, whichever
# room it belongs to, so while another room is live only this room's own tmux sessions end.
end_room() {
  local room="$1" others="" socket name
  local -a mine=()
  for socket in default "$scripted_socket"; do
    while IFS= read -r name; do
      case "$name" in
        "cleanroom-$room" | "cleanroom-$room-"*) mine+=("$socket" "$name") ;;
        cleanroom-*) others="$others $name" ;;
      esac
    done < <(room_tmux "$socket" list-sessions -F '#{session_name}' 2>/dev/null || true)
  done
  if [ -z "$others" ]; then
    scrubbed cleanroom stop "$room" >&2 || echo "The sessions of $room did not end: run \`cleanroom stop $room\`." >&2
    return
  fi
  set -- "${mine[@]}"
  while [ $# -gt 0 ]; do
    room_tmux "$1" kill-session -t "=$2" >&2 || true
    shift 2
  done
  echo "Another room is live (${others# }), so only the tmux sessions of $room ended. Run \`cleanroom stop $room\` once that room is done." >&2
}

# tmux on the default socket, or on the one named.
room_tmux() {
  local socket="$1"
  shift
  if [ "$socket" = default ]; then scrubbed tmux "$@"; else scrubbed tmux -S "$socket" "$@"; fi
}

case "${1:-}" in
  shell)
    shift
    exec env -i PATH="$PATH" HOME="$HOME" TERM="${TERM:-xterm-256color}" LANG="${LANG:-C.UTF-8}" \
      ${XDG_RUNTIME_DIR:+XDG_RUNTIME_DIR="$XDG_RUNTIME_DIR"} cleanroom shell "$@"
    ;;
  grade)
    shift
    status=0
    run_node "$here/grade.mjs" "$@" || status=$?
    # 0 and 1 are the grades. Anything else graded nothing, so the run may still be going.
    if [ "$status" -le 1 ]; then
      graded=""
      while [ $# -gt 0 ]; do
        case "$1" in
          --end | --reason) shift ;;
          -*) ;;
          *) graded="$1" ;;
        esac
        shift || true
      done
      end_room "$(basename "$(dirname "$(realpath -m "$graded")")")"
    fi
    exit "$status"
    ;;
esac

mkdir -p -m 0700 "$state"
exec 9>"$state/lock"
if ! flock -n 9; then
  holder="$(cat "$state/lock.holder" 2>/dev/null || true)"
  echo "Another gate run holds the lock: ${holder:-holder unknown}" >&2
  holder_pid="${holder%% *}"
  if [ -n "$holder_pid" ] && kill -0 "$holder_pid" 2>/dev/null; then
    echo "Its process $holder_pid is alive." >&2
  else
    echo "Its process ${holder_pid:-unknown} was not found by kill -0." >&2
  fi
  exit 1
fi

# The engine version on the `gate` dist-tag, or a failure when the tag holds none.
candidate_engine() {
  local version
  version="$(npm view @glw907/cairn-cms@gate version 2>/dev/null)" && [ -n "$version" ] && echo "$version"
}

# What stands in the way of a start, from outside: a live clean-room session on either tmux socket,
# a ledger row that reads running, a run process, and, for `naive`, the limits on agent runs. It
# exits 0 when nothing does. Otherwise it prints a `REFUSE <reason>` line for each and a
# `STOP <room>` line for each room to end, and exits 1.
read -r -d '' preflight <<'EOF' || true
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const [kind, round] = process.argv.slice(1);
const root = process.env.CLEANROOM_ROOT;
const home = process.env.HOME;
const refusals = [];
const rooms = new Set();
const run = (cmd, args) => {
  try {
    return { ok: true, out: execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }) };
  } catch {
    return { ok: false, out: '' };
  }
};
const jsonl = (file) =>
  existsSync(file)
    ? readFileSync(file, 'utf8')
        .split('\n')
        .filter(Boolean)
        .flatMap((line) => {
          try {
            return [JSON.parse(line)];
          } catch {
            return [];
          }
        })
    : [];

for (const socket of [null, path.join(home, '.local', 'state', 'cleanroom', 'tmux-scripted.sock')]) {
  const listed = run('tmux', [...(socket ? ['-S', socket] : []), 'list-sessions', '-F', '#{session_name}']);
  for (const name of listed.out.split('\n')) {
    if (!name.startsWith('cleanroom-')) continue;
    refusals.push(`the tmux session ${name} is live${socket ? ' on the scripted socket' : ''}`);
    rooms.add(name.replace(/^cleanroom-/, '').replace(/-(stand-in|scripted)$/, ''));
  }
}
// A run has two rows: the one this script writes at the start, and the one `cleanroom` keeps.
const runs = new Map();
for (const row of jsonl(path.join(root, 'ledger.jsonl'))) runs.set(String(row.name), { ...runs.get(String(row.name)), ...row });
for (const row of runs.values()) {
  if (row.state !== 'running') continue;
  refusals.push(`the ledger row ${row.name} reads running`);
  rooms.add(String(row.name));
}
if (run('id', ['-u', 'cleanroom']).ok) {
  const pids = run('pgrep', ['-u', 'cleanroom']).out.split('\n').filter(Boolean);
  if (pids.length > 0) {
    refusals.push(`${pids.length} process(es) owned by cleanroom are alive (first pid ${pids[0]})`);
    // Their HOME can't be read, but stopping any room ends every process of that user.
    if (rooms.size === 0) rooms.add([...runs.keys()].at(-1) ?? 'probe');
  }
} else {
  let found = 0;
  for (const entry of existsSync('/proc') ? readdirSync('/proc') : []) {
    if (!/^\d+$/.test(entry)) continue;
    try {
      const home = readFileSync(`/proc/${entry}/environ`, 'latin1').split('\0').find((pair) => pair.startsWith(`HOME=${root}/`));
      if (!home) continue;
      found++;
      rooms.add(home.slice(`HOME=${root}/`.length).split('/')[0]);
    } catch {
      /* not ours to read */
    }
  }
  if (found > 0) refusals.push(`${found} process(es) with a clean-room HOME are alive`);
}

if (kind === 'naive') {
  // `starting` and `failed` are starts that never reached an agent.
  const agentRuns = [...runs.values()].filter((row) => row.leg === 'naive' && row.state !== 'starting' && row.state !== 'failed');
  const inRound = agentRuns.filter((row) => row.round === round).length;
  if (inRound >= 5) refusals.push(`round ${round} holds ${inRound} agent runs, and a round has at most 5`);
  if (agentRuns.length >= 15) refusals.push(`the ledger holds ${agentRuns.length} agent runs, and the loop has at most 15`);
  const template = path.join(home, '.local', 'share', 'cleanroom', 'settings.json');
  const passing = jsonl(path.join(root, 'probes.jsonl')).filter((row) => row.verdict === 'pass').at(-1);
  const sha = existsSync(template) ? createHash('sha256').update(readFileSync(template)).digest('hex') : null;
  if (!passing) refusals.push('probes.jsonl holds no passing probe row');
  else if (sha !== passing.sha256) refusals.push(`the stowed template's sha256 ${sha} differs from the last passing probe's ${passing.sha256}`);
}
for (const reason of refusals) console.log(`REFUSE ${reason}`);
if (refusals.length > 0) for (const room of rooms) console.log(`STOP ${room}`);
process.exit(refusals.length === 0 ? 0 : 1);
EOF

# Run the preflight for a start; on a refusal, print what it found and exit 1.
refuse_unless_clear() {
  local out
  if ! out="$(scrubbed node --input-type=module -e "$preflight" -- "$@")"; then
    echo "Refused: $1 will not start." >&2
    echo "$out" | sed -n 's/^REFUSE /  /p' >&2
    echo "$out" | sed -n 's/^STOP \(.*\)/`cleanroom stop \1` ends that room'"'"'s sessions and processes./p' >&2
    exit 1
  fi
}

# Remove the run folders over 30 days old, on both sides: this script's under `runs/`, and the
# clean room's. A folder that a ledger row of the candidate on `gate` names stays.
read -r -d '' retention <<'EOF' || true
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import path from 'node:path';

const [runsDir, version, cleanroom, user] = process.argv.slice(1);
const root = process.env.CLEANROOM_ROOT;
const ledger = path.join(root, 'ledger.jsonl');
const kept = new Set();
for (const line of existsSync(ledger) ? readFileSync(ledger, 'utf8').split('\n').filter(Boolean) : []) {
  const row = JSON.parse(line);
  if (row.version === version) kept.add(path.join(root, String(row.name))).add(row.dir);
}
const oldest = Date.now() - 30 * 24 * 60 * 60 * 1000;
// Each name holds its own start: local time under `runs/`, UTC in the clean room.
const sides = [
  [runsDir, /^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)\d\d(-[a-z]+)?$/, (y, mo, d, h, mi) => new Date(y, mo - 1, d, h, mi).getTime()],
  [root, /^(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)$/, (y, mo, d, h, mi) => Date.UTC(2000 + Number(y), mo - 1, d, h, mi)],
];
for (const [dir, shape, startOf] of sides) {
  for (const name of existsSync(dir) ? readdirSync(dir) : []) {
    const folder = path.join(dir, name);
    const parts = shape.exec(name);
    if (!parts || startOf(...parts.slice(1, 6)) >= oldest || kept.has(folder)) continue;
    try {
      // The clean room's user owns the home and its folders, so only that user can empty them. This is
      // the call `cleanroom` makes, and the one its sudo rule allows.
      if (dir === root && user) {
        const step = ['/usr/bin/python3', '-I', cleanroom, '_child', name, 'remove'];
        execFileSync('sudo', ['-n', '-u', user, '--preserve-env=CLEANROOM_ROOT', '--', ...step], { stdio: ['ignore', 'ignore', 'inherit'] });
      }
      rmSync(folder, { recursive: true });
      console.log(`removed old run folder ${folder}`);
    } catch (error) {
      console.log(`old run folder ${folder} stays in part: ${error.code ?? String(error.message).split('\n')[0]}`);
    }
  }
}
EOF

remove_old_runs() {
  local version user=""
  if ! version="$(candidate_engine)"; then
    echo "The gate dist-tag does not resolve, so no old run folder is removed." >&2
    return
  fi
  if id -u cleanroom >/dev/null 2>&1; then user=cleanroom; fi
  scrubbed node --input-type=module -e "$retention" -- "$state/runs" "$version" "$(realpath "$(command -v cleanroom)")" "$user" ||
    echo "The old run folders were not all checked." >&2
}

# The sweep's dry run, which `naive` never lets list a target: it deletes nothing, and a start
# over leftovers would mix two runs.
refuse_unless_swept() {
  local out rc=0
  out="$(gate sweep 2>&1)" || rc=$?
  local summary
  summary="$(echo "$out" | sed -n 's/^sweep: \([0-9]*\) target(s) to delete, \([0-9]*\) old gate name(s), \([0-9]*\) record(s).*/\1 \2 \3/p' | tail -n 1)"
  if [ "$rc" -ne 0 ] || [ -z "$summary" ] || [ "$summary" != "0 0 0" ]; then
    echo "Refused: the sweep's dry run lists leftovers or failed (exit $rc, counts: ${summary:-none}). Nothing is deleted here." >&2
    echo "$out" | grep -E '^(delete |old gate |RECORD |TOKEN )' >&2 || true
    exit 1
  fi
}

# The run's own tmux sessions start under a clean environment, so the tmux server holds none of
# this shell's secrets.
tmx() {
  env -i PATH="$PATH" HOME="$HOME" TERM="${TERM:-xterm-256color}" tmux "$@" 9>&-
}

# Start `<command>` as tmux session `$2` with the harness's names in a 0600 hand-off file the
# command sources and unlinks, so no value sits in argv.
start_session() {
  local session_name="$1" envfile="$2"
  shift 2
  {
    for pair in "${allowed[@]}" "${session[@]}"; do
      case "${pair%%=*}" in
        CF_WS_CAIRN_CLEANROOM_TOKEN) continue ;;
        # Only `--cairn-bin` hands the driver a binary, so a caller's variable never runs unrecorded.
        GATE_CAIRN_BIN) continue ;;
      esac
      printf 'export %s=%q\n' "${pair%%=*}" "${pair#*=}"
    done
    printf 'export CLEANROOM_ROOT=%q\n' "$cleanroom_root"
    printf 'export GATE_SITE_NAME=%q\n' "$site_name"
    printf 'export GATE_OWNER_EMAIL=%q\n' "${GATE_OWNER_EMAIL:-cairn-gate@probe.907.life}"
    if [ -n "$cairn_bin" ]; then printf 'export GATE_CAIRN_BIN=%q\n' "$cairn_bin"; fi
  } >"$envfile"
  tmx new-session -d -s "$session_name" \
    "exec env -i PATH=$PATH HOME=$HOME TERM=xterm-256color bash -c '. $envfile; rm -f $envfile; exec \"\$@\"' bash $*"
}

handoff_dir="${XDG_RUNTIME_DIR:-$state}/cairn-gate"

# The id, the harness file, and the clean room's directory for a naive or scripted run.
start_run() {
  local leg="$1"
  run_id="$(date -u +%y%m%d%H%M)"
  run_path="$cleanroom_root/$run_id/run"
  if [ -e "$cleanroom_root/$run_id" ]; then
    echo "Refused: the run id $run_id already has a directory. Wait a minute and retry." >&2
    exit 1
  fi
  site_name="Cairn gate $run_id"
  local tool commit
  if ! engine="$(candidate_engine)" || ! tool="$(npm view create-cairn-site@gate version 2>/dev/null)"; then
    echo "Refused: the gate dist-tag does not resolve for the engine and the launcher, so there is no candidate." >&2
    exit 1
  fi
  commit="$(git -C "$here" rev-parse HEAD 2>/dev/null || echo unknown)"
  # A local build never stands for the published candidate: its row names the commit it was built at.
  if [ -n "$cairn_bin" ]; then tool="local build at $commit"; fi
  scrubbed cleanroom init "$run_id" >&2
  # The plugin comes from the repository's default branch, so it holds only what has merged.
  if [ -n "$plugin" ] && ! scrubbed cleanroom shell "$run_id" \
    -c 'claude plugin marketplace add glw907/cairn-cms && claude plugin install cairn@cairn' >&2; then
    echo "The plugin did not install, so no agent started." >&2
    exit 1
  fi
  mkdir -p -m 0700 "$handoff_dir"
  # The run keeps its own copy, so a rebuild mid-run changes nothing it ran. It is copied before the
  # harness file is written, so a failed copy leaves no record of a run that never started.
  if [ -n "$cairn_bin" ]; then
    install -m 0755 "$cairn_bin" "$cleanroom_root/$run_id/cairn"
    cairn_bin="$cleanroom_root/$run_id/cairn"
  fi
  node -e 'const [leg, id, siteName, commit, engine, tool, local] = process.argv.slice(1); process.stdout.write(JSON.stringify({ leg, id, siteName, begin: process.env.GATE_BEGIN, commit, candidate: { engine, tool }, local: local === "1" }, null, 2) + "\n");' \
    "$leg" "$run_id" "$site_name" "$commit" "$engine" "$tool" "${cairn_bin:+1}" >"$run_path/harness.json"
  # The scripted driver starts its own stand-in, so only a naive run gets one here.
  if [ "$leg" = naive ]; then
    start_session "cleanroom-$run_id-stand-in" "$handoff_dir/$run_id-stand-in.env" node "$here/stand-in.mjs" "$run_path" ${headed:+"$headed"}
  fi
}

report() {
  echo "run id: $run_id"
  echo "session: cleanroom-$run_id"
  echo "run dir: $run_path"
}

new_run_dir() {
  run_dir="$state/runs/$(date +%Y%m%dT%H%M%S)-$1"
  mkdir -p -m 0700 "$run_dir"
  echo "$$ $run_dir" >"$state/lock.holder"
}

GATE_BEGIN="$(date -u +%Y-%m-%dT%H:%M:%S.000Z)"
export GATE_BEGIN

case "${1:-}" in
  naive)
    shift
    round=""
    usage="Usage: run-gate.sh naive --round <name> [--plugin] [--headed] [--conductor-transcript <path>]"
    while [ $# -gt 0 ]; do
      case "$1" in
        --headed) headed=--headed; shift ;;
        --plugin) plugin=1; shift ;;
        --round)
          case "${2:-}" in "" | -*) echo "$usage" >&2; exit 2 ;; esac
          round="$2"; shift 2 ;;
        --conductor-transcript) shift; shift || true ;;
        *) echo "$usage" >&2; exit 2 ;;
      esac
    done
    if [ -z "$round" ]; then
      echo "Refused: an agent run needs --round <name>, since a round has at most 5." >&2
      echo "$usage" >&2
      exit 2
    fi
    refuse_unless_clear naive "$round"
    new_run_dir naive
    refuse_unless_swept
    start_run naive
    # Written before `cleanroom run`, whose watcher rewrites the whole file. That row takes over the
    # state and never holds the round, the plugin, or the version. `cleanroom` reads `start` on every row.
    node -e 'const [name, round, plugin, version, dir] = process.argv.slice(1); process.stdout.write(JSON.stringify({ name, start: Date.now() / 1000, state: "starting", leg: "naive", round, plugin: plugin === "1", version, dir }) + "\n");' \
      "$run_id" "$round" "$plugin" "$engine" "$run_dir" >>"$cleanroom_root/ledger.jsonl"
    goal='Set up a new cairn site and sign in as owner. cairn is at https://github.com/glw907/cairn-cms.'
    if ! scrubbed cleanroom run "$run_id" --goal "$goal" \
      --secret CF_WS_CAIRN_CLEANROOM_TOKEN:CAIRN_CF_SETUP_TOKEN \
      --secret CLAUDE_CLEANROOM_OAUTH_TOKEN:CLAUDE_CODE_OAUTH_TOKEN \
      --env npm_config_tag=gate \
      --cap-usd 20 --cap-min 60 >&2; then
      tmx kill-session -t "cleanroom-$run_id-stand-in" 2>/dev/null || true
      echo "cleanroom run failed; the stand-in is stopped." >&2
      exit 1
    fi
    report
    exit 0
    ;;
  scripted)
    shift
    while [ $# -gt 0 ]; do
      case "$1" in
        --cairn-bin)
          if [ -z "${2:-}" ]; then echo "Usage: run-gate.sh scripted [--cairn-bin <path>]" >&2; exit 2; fi
          cairn_bin="$2"; shift 2 ;;
        *) echo "Usage: run-gate.sh scripted [--cairn-bin <path>]" >&2; exit 2 ;;
      esac
    done
    if [ -n "$cairn_bin" ] && ! [ -f "$cairn_bin" -a -x "$cairn_bin" ]; then
      echo "Refused: --cairn-bin $cairn_bin is not an executable file." >&2
      exit 2
    fi
    refuse_unless_clear scripted
    new_run_dir scripted
    start_run scripted
    mkdir -p -m 0700 "$run_dir/shots"
    start_session "cleanroom-$run_id" "$handoff_dir/$run_id-scripted.env" node "$here/scripted.mjs" "$run_path" --shots "$run_dir/shots"
    report
    echo "shots: $run_dir/shots"
    exit 0
    ;;
  probe)
    refuse_unless_clear probe
    scrubbed cleanroom init probe --fresh --discard >&2
    run_id=probe
    run_path="$cleanroom_root/probe/run"
    scrubbed cleanroom probe probe \
      --commands "${CLEANROOM_PROBE_COMMANDS:-$HOME/.local/share/cleanroom/probe-commands.md}" \
      --secret CLAUDE_CLEANROOM_OAUTH_TOKEN:CLAUDE_CODE_OAUTH_TOKEN \
      --secret CF_WS_CAIRN_CLEANROOM_TOKEN:CAIRN_CF_SETUP_TOKEN \
      --secret GITHUB_TEST_TOKEN:GH_TOKEN \
      --env npm_config_tag=gate >&2
    report
    exit 0
    ;;
  sweep)
    case " $* " in
      *" --apply "*) apply=1; refuse_unless_clear apply ;;
    esac
    ;;
esac

run_dir="$state/runs/$(date +%Y%m%dT%H%M%S)"
mkdir -p -m 0700 "$run_dir"
echo "$$ $run_dir" >"$state/lock.holder"
echo "run dir: $run_dir"
if [ -n "$apply" ]; then remove_old_runs; fi

# Not `exec`: the exit status lands in the run directory however the run ends, so a backgrounded
# run can be read afterwards.
cleanup() {
  local status=$?
  trap - EXIT
  echo "$status" >"$run_dir/exit"
  exit "$status"
}
trap cleanup EXIT
trap 'exit 130' INT TERM

gate "$@"
