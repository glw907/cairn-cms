# Every `cairn` command runs through one frame

## Status

Accepted

## Context

The package is replacing its three bins, `cairn-manifest`, `cairn-audit`, and `cairn-guidance`, with
one bin, `cairn`. Later work adds about 11,500 lines of commands, and each new command copies the
shape of the first. Today each bin parses its own arguments, prints for itself, and picks its own
exit codes.

## Decision

The options were:

1. One file per command that parses and prints for itself, as the three bins do.
2. One bin, `src/lib/cli/bin.ts`, that runs a frame. The frame reads the command name, loads the
   command's module through a literal table of `() => import('./commands/<name>.js')` entries, and
   hands it the rest of the arguments.
3. A command-line framework.

We pick option 2. `node:util` `parseArgs` covers the options, and a framework is a dependency every
site installs. A literal specifier keeps `check:layers`, knip, and `workers-env-reach.test.ts` able
to follow each command, since all three read an `import()` call with a string argument.

Each command module exports its `parseArgs` options, `maxPositionals`, its help text, its
`failureCode`, an optional `usageCode`, and a `run` function. `run` returns an outcome: an exit
code, text for stdout and stderr, or a value printed as JSON. `src/lib/cli/command.ts` holds that
contract, and `src/lib/cli/frame.ts` holds the table and `runCli`, which tests call in process.

The frame gives every command the same edges:

- `-h` and `--help`, anywhere before a `--`, print the command's help and exit 0.
- A usage error prints the message, a blank line, and the help on stderr. An unknown command, an
  unknown root option, or no command at all exits 2 with the root help. An unknown option or an extra
  positional argument exits with the command's `usageCode`: 2, or 3 under `doctor`, whose schema
  gives 2 to CRITICAL. No usage error throws, so `scripts/checks/errors.json` lists none.
- A throw that `run` doesn't handle prints its message on stderr, with no stack, and exits with the
  command's `failureCode`: 1 for `manifest` and `guidance`, 2 for `audit`, as their bins do today,
  and 3 for `doctor`. A failure the person can fix names a registered condition and its remedy
  (record 0003).

`src/lib/cli/report/` alone writes to the streams. It sets `process.exitCode` and never calls
`process.exit`, so a piped stdout flushes. A test holds each command's help equal to a recorded file
under `src/tests/fixtures/cli-help/`.

`cairn help agents` prints `docs/admin/set-up-with-an-agent.md` from the installed package, which
it finds through the package's own `package.json` export. The agent contract stays one page.

## Consequences

A new command is one file in `src/lib/cli/commands/`, one table row, and one line in the root help,
and `help`, `--help`, the usage error, and the exit codes come with it. A command's import cost lands
only when it runs, so `cairn help agents` loads no Vite. `cli` is the last row of the layer order, so
a command may import any engine folder, and no engine folder imports a command. Undoing this means a
parser per command again.
