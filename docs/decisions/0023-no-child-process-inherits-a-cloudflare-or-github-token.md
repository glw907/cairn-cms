# No child process inherits a Cloudflare or GitHub token

## Status

Accepted

## Context

The `cairn` command starts npm, Git, and Node. Each child used to get the whole environment, so a command run in a shell that holds a
deploy token passed the token to npm, and so to the code of every dependency npm runs.

## Decision

Options: (1) pass everything, as before; (2) pass a named few variables; (3) drop a named few. We pick 3. Option 2 breaks the npm,
proxy, and Git settings that real machines and the test harness put in the environment.

`src/lib/cli/site/child.ts` starts every child and holds the list of names it drops, matched without case on Windows. A caller can hand
one child a value by name, and that value is applied after the drop.

## Consequences

A new Cloudflare or GitHub token name must join the list, since a name that isn't on it still reaches every child. A site whose `.npmrc`
reads `${GITHUB_TOKEN}` can't install through cairn. A token in a file, such as the user's `.npmrc`, is still within a child's reach. Every
process the command starts must start in `child.ts`. Undoing this means deleting the list.
