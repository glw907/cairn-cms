# One private file holds setup's two keys until the site is live

## Status

Accepted. Replaces 0032, whose choice of place and mode stands.

## Context

Decision 0032 keeps the app's key in `.cairn/app-key.json` until the site is live. A site with the contact form has a
second secret, the one for Turnstile, and its first deploy is refused while a declared secret is unset.
`cf deploy --secrets-file` reads one file. Setup creates that file once and refuses to write over it.

## Decision

Options: (1) a second private file, the plainest; (2) the keychain; (3) one file, written whole again with both keys
under a new private name and renamed over the first. The deploy can't read a second file beside the first. We pick 3.
The place, the modes, the symbolic link rule, and the deletion stay as 0032 has them. Setup learns to scrub the second
secret before any later command can print it.

## Consequences

Turnstile's secret is on disk for the same few minutes as the app's key. A stop between the write and the rename leaves
the first file whole. To undo, set the second secret after the deploy, which means the deploy can't declare it.
