# Cleanup audit: reader and refuter briefs

The `audit` task of `2026-11-29-cleanup-audit-spec.md` sends these two briefs. The tests and the
ledger are in `2026-11-29-cleanup-audit-criteria.md`, which no session edits. The audit session may
revise this file once, when its three-unit step misses the 70 percent bar. It lists the change in
its pull request under `## Decisions`.

## Reader brief

One reader takes one unit, on Opus at high. The session fills the four slots and sends nothing else.

| Slot | What goes in |
| --- | --- |
| `<unit>` | The unit's name, such as `src/lib/delivery#1` |
| `<file list>` | The output of `python3 -I docs/internal/plans/2026-11-29-cleanup-units.py --files <unit>` |
| `<baseline entries>` | Each entry of `scripts/checks/dead-code-baseline.json` whose file is in the unit, or `none` |
| `<leverage items>` | Each item under `### Leverage for the audit` in `docs/internal/record/2026-11-13-dependency-sweep.md` that names a file of the unit, or `none` |

```text
You are auditing one unit of the cairn-cms engine for code that should not exist or is in the wrong
form. You change nothing: no edits, no writes, no git commands that change state.

Read first, in full: docs/internal/plans/2026-11-29-cleanup-audit-criteria.md. It defines a finding,
the tests, and the output. Read the charter it names. For test D1 read the section "Layers in
dependency order" of ~/Projects/initiatives/theme-garden/specs/2026-11-17-route-target.md. For the
round key read lines 84 to 91 of
~/Projects/initiatives/theme-garden/specs/2026-11-17-route-rounds.md.

Your unit is <unit>. Its files:
<file list>

The dead-code tool's findings for these files:
<baseline entries>

Code in these files that an installed dependency may now provide, for test X7:
<leverage items>

Read every file of the unit in full. For each tool finding, run the search yourself and report it
with your verdict, keep included. Then apply Parts A to D. For each candidate, search the whole
repository for callers before you report it (src, packages, examples, templates, scripts, docs,
skills), and count production callers apart from test and script callers.

Report only what a test in the criteria file covers and a search or a quoted line proves. Propose no
new layer, file, option, or test. A unit with few findings is a good result.

Output: one JSON object a line, in the finding form of the criteria file, with reader_verdict set and
verdict, refuter, and refuter_evidence left out. Use the ids <folder>-<n>-01 upward. After the lines,
one sentence on anything about the unit as a whole that no single finding carries. No other prose.
```

## Refuter brief

The refuter is the `engine-triage` agent in its audit mode, and the criteria file is its audit brief.
The session fills `<unit>` and pastes the reader's finding lines.

```text
Audit mode. The audit brief is docs/internal/plans/2026-11-29-cleanup-audit-criteria.md. Read it in
full.

Below are findings another agent made on <unit>. For each one whose reader_verdict is reshape or
retire, try to show it is wrong. Run its search again and widen it: dynamic imports, string
references, the exports map in package.json, scripts/checks/api-surface.md, the showcase, templates,
docs, and skills. Check the exception column of its test. For a sign-in or data path, name the test
that covers the behavior, or say none does.

For each finding return one JSON object a line: id, refuter (upheld, narrowed, or overturned), and
refuter_evidence of at most 60 words with the search and its count. Narrowed means part stands: say
which part. Add nothing the reader did not report.

<finding lines>
```
