# `check:errors` sorts each failure by who can fix it

## Status

Accepted

## Context

`src/lib` raises its failures four ways: a plain `Error`, a built-in class such as `TypeError`, one of
ten error subclasses, and a `CairnError` that names a registered condition and carries its remedy.
Nothing decides which form a new failure takes. Measured on 2026-12-04, the library builds 166 plain
errors and 10 typed ones, and it makes 31 bare `console` calls. A site developer who meets a plain
error reads a message with no remedy, and a site that wants to tell one failure from another has
only the message text to compare.

## Decision

Options: (1) state the rule in the code idioms and hold it by review; (2) a lint rule that bans
`new Error`; (3) one list, `scripts/checks/errors.json`, and one check, `check:errors`, that reads
every script's syntax tree. We pick 3, because a lint rule can't tell a kept engine mistake from a
missed conversion, and a list with a reason per entry can.

- A failure an owner or a site developer can fix is a `CairnError` with a registered condition and
  a remedy.
- A mistake in engine code is a plain `Error` whose message opens `cairn: ` (or a command's own
  prefix, such as `cairn-guidance: `), and it sits on the check's list by file, message, and reason.
  The list holds at most 55.
- A typed error's text is its message, then its condition's remedy. The message alone is its
  `detail`, for a screen that shows an editor the words without the fix.
- Site code narrows on `conditionId`, never on the class. `CairnError` stays off every published
  path, so a site can't build one.

The check fails on a plain error the list doesn't allow, in every form: thrown, built on one line
and thrown on another, passed to `Promise.reject`, a built-in class, called without `new`, and in a
component's script. It also fails on a `CairnError` whose condition is no registered string, an
error class the list doesn't name, and a `console` call outside the list's kept files.

## Consequences

A new failure takes a condition or a list entry before it lands, and the list's reason says why an
engine mistake can't reach a person who could fix it. The round that converts today's throws keeps
per-task pending counts beside the list; each task deletes its own file, and when the last goes the
list is the whole answer. The check costs one script, one JSON file, and well under a second a run;
undoing it removes those and one registry row. It reads `.ts`, `.js`, and `.svelte` scripts, and it
ignores a throw inside a string or a comment.
