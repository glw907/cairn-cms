# A site's features are an on/off list in its record

## Status

Accepted.

## Context

Search, the contact form, and tag pages each add routes to a site, and not every site wants all three. Events comes
later and needs a content type as well. The choice has to be one an owner can change after the site is made.

## Decision

Options: (1) every feature is always on, the plainest; (2) an add-on system with a `cairn add` command; (3) a
`features` list in `cairn-site.json`. We pick 3, because only events needs more than on and off. A feature's route
files are shells, short files that hand the work to cairn, and `cairn update` adds and removes them with the list.

## Consequences

An owner turns a feature on or off by editing the record and running `cairn update`. That command never rewrites an
owner's file, so a feature that needs lines in `cloudflare.config.ts` also needs them added by hand. To undo, treat
every feature as on and drop the key from the record's schema, which changes every site's record.
