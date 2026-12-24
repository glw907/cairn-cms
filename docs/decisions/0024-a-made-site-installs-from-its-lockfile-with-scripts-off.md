# A made site installs from its lockfile with scripts off

## Status

Accepted

## Context

A made site's two workflows ran `npm install` with no lockfile. Each run took the newest release that `package.json` allows for every
dependency, and ran that release's install script. The deploy workflow later starts `cf` with the Cloudflare token, and an install
script could replace that `cf`.

## Decision

Options: (1) keep `npm install`; (2) `npm ci`; (3) `npm ci --ignore-scripts`; (4) option 3 with a list of packages whose scripts may run.
We pick 3. New sites on two themes and a copy of the showcase all built this way. Both new sites also passed `cairn doctor`, so no
package needs an exception.

Both workflows run `npm ci --ignore-scripts`, and a new site's README gives the same command.

## Consequences

The site's `package-lock.json` must be committed, because `npm ci` fails without it. `siteFiles` doesn't return the lockfile, since npm
writes it. A developer who adds a dependency that needs its install script must run that script in a step of their own.

A deploy no longer picks up new releases by itself, security fixes included. A site keeps its locked versions until its developer updates
them, and cairn writes no update bot's config.

This doesn't stop a dependency's code from running in the check and build steps, where it can still replace the `cf` that the token
steps start. The code of `cf` and its dependencies also runs with the token. Undoing this means changing the install line in the two
workflows, the README, and `claude/snippets/check.yml`.
