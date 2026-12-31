# The launcher installs the engine at its own version

## Status

Accepted.

## Context

`npx cairn new` works only where the engine is installed. In an empty folder npm fetches another person's package named
`cairn`. A first command must come from a name we own.

## Decision

Options: (1) tell people to install the engine, then run it, the plainest, and two commands; (2) publish
`create-cairn-site`, which installs the engine at the launcher's own version and runs it; (3) put setup in the launcher.
We pick 2. The launcher has no dependency and no setup logic, and names no npm tag.

## Consequences

Three packages publish together at one version, and a launcher without its engine fails. The launcher rarely changes. To
undo, deprecate the package and use option 1.
