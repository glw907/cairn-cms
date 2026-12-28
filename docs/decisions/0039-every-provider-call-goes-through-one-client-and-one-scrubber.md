# Every provider call goes through one client and one scrubber

## Status

Accepted.

## Context

Setup holds a Cloudflare session, a deploy token, an app key, installation tokens, and a sign-in token, and it
talks to three hosts. A token leaks through an error message, a followed redirect, or a test hook that moves a
call to another host.

## Decision

Options: (1) each module calls `fetch` and words its own errors, the plainest; (2) one HTTP client bound to one
origin, with a 15-second limit and no redirect followed, one runner for `cf`, and one scrubber that every output
path calls; (3) a provider's SDK for each service. We pick 2. Tests reach the stand-ins through an `endpoints`
argument that only a test passes. No environment variable or flag can move a call to another host.

## Consequences

A new provider call costs a line in a client module, never a new `fetch`. The scrubber must learn each secret
when it is made, and each credential task tests that. Loosening the rule is one edit in `http.ts`, so a reviewer
of that file reads this record first. Task `live-transport` tests each rule.
