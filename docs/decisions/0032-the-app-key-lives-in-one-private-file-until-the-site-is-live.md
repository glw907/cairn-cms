# The app's key lives in one private file until the site is live

## Status

Replaced by 0049, which adds a second key to the file. The choice of place and mode stands.

## Context

<!-- vale Google.Quotes = NO -->

GitHub returns the app's private key once. Setup acts as the app with it, `cf deploy` needs it as the Worker's
secret, and a stopped run must continue. GitHub prefers a key vault and allows an environment variable.
Geoff chose a private file, "assuming that's reasonable security practice".

<!-- vale Google.Quotes = YES -->

## Decision

Options: (1) the keychain, plus a temporary file for the deploy; (2) one file, `.cairn/app-key.json`, in the form
`cf deploy --secrets-file` reads; (3) the environment only, the plainest, which can't continue a stopped run. We
pick 2. The file is created with mode 0600 in a 0700 folder, after the ignore rule is on disk. A symbolic link is
refused, the key is never printed, and setup deletes the file when the site is live.

## Consequences

The key sits on disk for minutes and reaches one repository. Deleting the file doesn't revoke the key, since the
Worker holds a copy. On Windows a mode has no effect, and the user folder's access list protects the file. To
undo, move the key behind the keychain in `key-file.ts`. `live-state` tests each rule.
