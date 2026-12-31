# The guard says who is signed in on the health check

## Status

Accepted.

## Context

`/healthz?live=1` asks GitHub for a token, which spends limits that publishing shares. Only an owner should be
able to ask. The route sits outside `/admin`, where the guard doesn't run, and only the guard knows how a site
signs people in.

## Decision

Options: (1) add a public helper that names the signed-in editor, which is plainest for a route and adds public
surface; (2) read the session a second time inside the health check, which misses a site's own identity; (3) have the
guard resolve the editor on this one request too, through the function its admin paths use. We pick 3. It sets or
clears `event.locals.cairnEditor` and does nothing else, so a visitor sees no difference.

## Consequences

The guard now reads a sign-in on one path outside `/admin`. A health route at another address gets
no live check. A second route that needs this is the moment to weigh option 1. To undo, delete the branch and the
capability test.
