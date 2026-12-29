# GitHub is set up by the owner's repository and the app alone

## Status

Accepted.

## Context

<!-- vale Google.Quotes = NO -->

Setup needs a repository, a GitHub App the site saves through, and a first push. A user token with `repo` scope
would reach every repository the owner has. GitHub's install page starts on "All repositories".

<!-- vale Google.Quotes = YES -->

## Decision

Options: (1) a user token with `repo` scope, the plainest; (2) the owner creates the repository, setup creates
the app from a manifest, the owner installs it on that repository, and setup acts only as the app; (3) the owner
does all of it by hand. We pick 2. Setup holds no user token and keeps no client secret. What a redirect carries
is a claim that setup checks with the app's JWT. Each installation token is limited to the one repository. An
install on anything else is deleted and asked for again.

## Consequences

The owner approves three GitHub pages, which start from one local page. An organization's repository is out of
reach until a later round. Only `src/lib/cli/setup/github/` holds a GitHub credential. To undo, replace that
folder. Measured on 2026-12-25 (setup-live research 3, G1 to G8).
