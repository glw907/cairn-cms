# No child process inherits a Cloudflare or GitHub token

## Status

Accepted

## Context

The `cairn` command starts npm, Git, and Node. Each child used to get the whole environment, so a command run in a shell that holds a
deploy token passed the token to npm, and so to the code of every dependency npm runs.

## Decision

Options: (1) pass everything, as before; (2) pass a named few variables; (3) drop a named few. We pick 3. Option 2 breaks the npm,
proxy, and Git settings that real machines and the test harness put in the environment.

`src/lib/cli/site/child.ts` starts every process the `cairn` command starts, and holds the list of names it drops, matched without case on
Windows. A caller can hand one child a value by name, and that value is applied after the drop.

## Consequences

A new Cloudflare or GitHub token name must join the list, since a name that isn't on it still reaches every child. A site whose `.npmrc`
reads `${GITHUB_TOKEN}` can't install through cairn. Any process the `cairn` command starts later must start in `child.ts` too. Undoing this
means deleting the list.

The drop stops code that reads its own environment, and it is no sandbox. A child can still read a token in a file, such as the user's
`.npmrc`, and on Linux, for example, it can read the environment that the parent process started with. The drop also doesn't reach code
that cairn loads into its own process, such as the site's Vite and Cloudflare configs under `cairn manifest` and `cairn doctor`. That code
has the whole environment, and so does any process it starts. The dev package's `cairn-media-seed` is a separate command. It can't
import `child.ts`, so it holds a second copy of the list and drops the same names from the environment it starts `cf` with. A test fails when
the two lists differ, so a new name must join both. Run without `--bucket`, it also loads the site's Cloudflare config into its own process, with the
whole environment.
