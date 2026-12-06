# The admin's scripts reach the server through one module

## Status

Accepted

## Context

Eight files in `src/lib/admin` build the CSRF header by hand, nine components read the token's
context with `getContext`, and two files call `fetch`. A new scripted request that forgets the
header fails only at run time, as a 403 from the guard. Nothing in review or the gate catches it.

## Decision

Options: (1) leave each caller to build its request, held by review; (2) a wrapper every caller may
skip; (3) one module, `client-action.ts`, that holds the admin's only `fetch` and the only place
that writes the CSRF header. We pick 3. A component reads the token with `useCsrfToken()` during
its init and passes the getter to `postAdminAction`, which reads a SvelteKit action result, or to
`sendAdminRequest`, which returns the raw response an upload needs. The getter runs at send time,
so a rotated token is the one sent. Only `CsrfField.svelte`, which writes the form field for a
plain form post, reads the context itself.

## Consequences

A new scripted request can't forget the header, and a change to it is one edit. Holding it costs
one argument a call. Undoing it means inlining the header again in each caller. The
`editor-calls` task shows it works: the CSRF tests pass unchanged and the live admin smoke passes.
