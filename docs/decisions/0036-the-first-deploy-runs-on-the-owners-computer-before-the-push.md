# The first deploy runs on the owner's computer, before the push

## Status

Accepted.

## Context

The Worker needs the app's key as a secret, and a deploy with a declared secret unset is refused. The generated
workflow deploys on every push with the deploy token alone.

## Decision

Options: (1) push first and give the workflow the key as a second Actions secret, the plainest; (2) deploy from
the owner's computer with `--secrets-file`, then store the deploy token and push; (3) set up no workflow. We pick
2. The key never enters GitHub. Later deploys keep the secret and the domain. A first workflow run that fails is
reported on the finished screen and doesn't undo the site.

## Consequences

The first workflow run repeats the deploy, which costs about a minute. The site is live before GitHub has its
code, so a stop between the two leaves a site whose repository is empty, and a rerun pushes. To undo, reorder the
step table. Measured on 2026-12-25 (setup-live research 3, C4, C6, G6).
