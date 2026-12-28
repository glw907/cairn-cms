# The `cf` profile is setup's Cloudflare session, and setup ends it

## Status

Accepted.

## Context

Setup creates Cloudflare resources as the owner. Cloudflare's own tool, `cf`, signs in with a link and a code and
keeps the session in the system keychain. Without a keychain it writes the session to a plain file.

## Decision

Options: (1) implement the sign-in and the API ourselves; (2) run the engine's pinned `cf` under the profile
`cairn-setup`, with `CLOUDFLARE_AUTH_USE_KEYRING=true` given to that child only; (3) the owner signs in with `cf`
first, the plainest, which leaves a wide sign-in behind. We pick 2. Setup deletes the profile when the site is
live. With no keychain it stops and names the token variable.

## Consequences

Setup depends on an exact `cf` version and parses its output, so it asks for JSON, checks each shape, and tests
against a stand-in that holds the measured shapes. `cf` becomes a runtime dependency of the engine. A `cf` bump
reruns those tests and, for a sign-in change, a live run. To undo, replace `cloudflare/run.ts`. Measured on
2026-12-25 with `cf` 1.4.0 (setup-live research 3, C1 to C8).
