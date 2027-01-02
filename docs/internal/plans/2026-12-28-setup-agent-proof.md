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

| Run id | Kind | Plugin | Snapshot | Docs tree | Grade | Minutes | First gap |
| --- | --- | --- | --- | --- | --- | --- | --- |
