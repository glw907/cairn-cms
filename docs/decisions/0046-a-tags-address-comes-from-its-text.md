# A tag's address comes from its text

## Status

Accepted.

## Context

A site with a tag vocabulary stores each tag as a lowercase hyphenated value. A site without one stores what the
editor typed, so "Gear" and "gear" are two tags. One address rule has to serve both, in any script.

## Decision

Options: (1) the exact string, the plainest; (2) pages only for tags in a vocabulary; (3) an address made from the
text. We pick 3. The text loses the accents on its Latin letters, becomes lowercase, and turns each run of anything
but letters, marks, and digits into one hyphen. Tags with the same address are one page that lists the posts of all.

## Consequences

`C`, `C++`, and `C#` share a page, and a site that needs them apart writes C sharp. A tag with no letter or digit has
no page. Changing the rule later breaks links that readers and search engines hold, so an undo needs redirects.
