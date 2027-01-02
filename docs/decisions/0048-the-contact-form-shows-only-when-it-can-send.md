# The contact form shows only when all its parts are set

## Status

Accepted.

## Context

The form needs an owner to mail, an email binding, two rate limits, and Turnstile's two keys. An owner can miss any of
them. Nobody who posts the form is trusted, and Turnstile is the check that keeps out bots.

## Decision

Options: (1) show the form and fail when a visitor sends, the plainest; (2) hide the form until every part is set. We
pick 2, so that nobody writes a message the site can't send. The log names the missing part. When Turnstile refuses a
post or doesn't answer, the form sends nothing, keeps the text, and asks the visitor to try again.

## Consequences

An outage at Turnstile stops the form for everyone. An owner who misses a part sees a page with no form, and
the log says why. To undo either half, change its one condition in the form's code. Nothing stored depends on it.
