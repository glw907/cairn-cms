# Setup writes the owner's first sign-in into the database

## Status

Accepted.

## Context

A new site has no editor, so nobody can ask it for a sign-in link. Cloudflare refuses mail from a new sending
domain for about a minute, so a first sign-in that depends on mail can fail on a working site.

## Decision

Options: (1) the owner asks the sign-in page for a link, the plainest, which needs an owner row and working
mail first; (2) a setup-only route on the site that mints a link; (3) setup writes the owner row and one
unbound sign-in row into the remote database with `cf d1 query`, and shows the link. We pick 3. The token comes
from the site's own `generateToken` and `hashToken`, lasts 10 minutes, and works once. Setup shows it only on
the finished screen and opens it. A rerun writes a new one.

## Consequences

Setup knows two table shapes, and an integration test runs its statements against the real migrations to catch
a change. Whoever holds the Cloudflare session could already write these rows, so the path adds no new power. To
undo, delete the step and keep option 1.
