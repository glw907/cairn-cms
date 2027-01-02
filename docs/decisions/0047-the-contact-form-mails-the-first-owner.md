# The contact form mails the first owner in the sign-in database

## Status

Accepted.

## Context

The form needs an address to send to. The site's files are in a repository that may be public, and an owner's address
doesn't belong there. The sign-in database already holds it, since setup adds the owner (decision 0038).

## Decision

Options: (1) a committed setting, the plainest; (2) a secret, one more thing to set and keep right; (3) the sign-in
database. A committed setting can publish the address. We pick 3, because the address there is already private and
already right. The form mails the owner added first, among the roles the site counts as owners.

## Consequences

A change of owner in the database changes who gets the mail. A site that signs people in through
Cloudflare Access alone may have no owner row, and then it has no form until one is added. To undo, read the address
from a secret, which every site with the form then has to set.
