<!-- vale Cairn.TwoHeadedHeading = NO -->

# Setup creates the deploy token, and it reaches the whole account

<!-- vale Cairn.TwoHeadedHeading = YES -->

## Status

Accepted.

## Context

<!-- vale Google.Quotes = NO -->

GitHub Actions deploys the site, so the repository needs a Cloudflare token. Cloudflare refuses a token policy
that names one Worker (code 1001). Geoff chose that setup creates the token, knowing it "covers every Worker in
the account".

<!-- vale Google.Quotes = YES -->

## Decision

Options: (1) the owner makes a token by hand, the plainest; (2) setup creates one with Workers Scripts Write and
D1 Write on the one account; (3) setup stores the owner's sign-in or a supplied token. We pick 2. The token has
no R2 permission and no expiry. A token supplied in `CAIRN_CF_SETUP_TOKEN` creates the deploy token and is never
stored. Review and the finished screen state the reach and how to revoke it.

## Consequences

A leaked repository secret can change every Worker and database in the account, so the docs tell an owner with
other important sites to use a separate account. Cloudflare shows the value once: a run that loses it deletes
that token by id or name and creates another. To undo, swap the policy in `cloudflare/token.ts`. Measured
2026-12-25: the pair applied the migrations and redeployed.
