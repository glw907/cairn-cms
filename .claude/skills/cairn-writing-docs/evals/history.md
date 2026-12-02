# Eval history

One entry per monthly cycle, newest first. The cycle writes the entry on its pull request's
branch, and Geoff's session records each of his calls there before the merge. Scores are `passed/graded` per suite on `main`, with pass^k beside
them.

## Entry format

```markdown
## YYYY-MM

- **Models:** the session model, the judge model, and the cycle's own model.
- **Sample:** sessions read, and how many were skipped as eval sessions.
- **Scores on `main`:** regression `p/g` (pass^k), capability `p/g` (pass^k).
- **Rows:**
  - `<failure mode or change>`: the call (now, defer, drop) and the outcome (the PR, the BACKLOG
    number, or why it was dropped).
```

## 2026-12

- **Models:** sessions on Sonnet 5.5 (`claude-sonnet-5-5`), the judge on Opus 5.5
  (`claude-opus-5-5`), and the cycle on Opus 5.5. These match 2026-10, so no model change. The
  sampled real sessions ran on Sonnet 5.5, Opus 5.5, and Fable 5.2 in their main loops.
- **Sample:** 30 of 32 qualifying sessions since 2026-10-26, newest first. Transcripts in the eval
  and trigger-test directories were skipped before the count. The 2026-11 cycle was a dry run, so
  its findings never reached Geoff. Its since date still applies, and 26 of its sessions are in
  this sample. Its two quoted lines were checked again. The four sessions since then (88bc674d,
  e32d91d4, 4f2ca910, 293f06e9) changed only code and had no failure: the three delete sessions'
  spec checks grep `docs/admin/` and `docs/editors/`, and 293f06e9 searched the docs before it
  decided. Geoff's decisions add 37 merged pull requests that touch `docs/editors/` or
  `docs/admin/`, with no review comment, and 61 approvals in the approval-queue store, whose notes
  concern product and design, not a page. The five open `#docs-process` items (#329, #371, #372,
  #374, #411) concern the release skill and the packaged skills. The six sources are unchanged
  since 2026-11-23.
- **Scores on `main`:** regression 33/33 (pass^3 on 11 of 11 cases), capability 5/6 (pass^3 on 1
  of 2 cases), run 20261201-095717-5e61 at 7aa44f82f. No errors or harness faults. The suite was
  rebuilt since 2026-10 and has 13 cases, down from 16. Its two capability cases are new since
  that entry, so neither can graduate. `editor-history-limit` failed trial 1 on a real miss. The
  session changed the bound and the editor page, but its searches after the first covered only the
  docs, so the doc comment in `content-routes.ts` still says "25 most recent publishes".
- **Rows:**
  - `A context edits an editor or admin page before it loads cairn-writing-docs` (14 of 25
    docs-editing sessions, none since 2026-11-16): **now**, outcome: BACKLOG #613 (Geoff, 2026-12-01). In 8 a subagent
    edited the page with no skill load, though its brief often named the skill (bf32a76e, 25c70c2c,
    e8eccfe6, a7c2623c, 60f8ec07, ae0e3d79, 3d50a697, 41d1b191). In 6 the main loop edited first,
    usually to fold a fact-check finding (e263785d, 9a8398b9, 33ef0207, c7018620, 0f7503ff,
    cbd9d808). The gate and the fresh fact-check still ran in all 14, and no page stayed stale.
    Recommended: a PreToolUse hook on Edit and Write under `docs/editors/` and `docs/admin/` that
    refuses the edit until the calling context has loaded the skill, built through `claude-infra`.
  - `Guidance change: a prompt to load a skill reaches about 70% invocation` (LangChain, "Evaluating
    Skills"): **now, folded into row 1**, outcome: the reason #613 gives for a hook (Geoff, 2026-12-01). A brief that names the skill is
    such a prompt, and the subagent cases in row 1 ignored it.
  - `A code-only change shows no docs search before it decides no page changes` (5 of 9 code-only
    sessions: d58ab965, 48504a8c, 67d0fbaa, 88bc674d, e32d91d4): **drop**, outcome: dropped (Geoff, 2026-12-01), since two cycles found no stale page.
    2026-11 deferred it until a page was found stale. None was: the two new sessions were internal
    deletions whose spec checks grep the docs, and main shows no reference to a removed name.

## 2026-10

- **Models:** sessions on Sonnet 5.5 (`claude-sonnet-5-5`, medium effort), the judge on Opus 5.5
  (`claude-opus-5-5`), and the cycle on Opus 5.5. This is the first entry, so there is no model
  change to compare.
- **Sample:** 3 real sessions since 2026-10-26 (92480ff1, 7187f1f6, 44708705), plus Geoff's docs
  decisions since that date (all approvals) and one `#docs-process` item (#90). 342 eval and
  trigger-test transcripts were skipped. Only 92480ff1 had a failure. The six sources in
  `sources.md` were read the same day the list was written, so nothing had changed.
- **Scores on `main`:** regression 36/36 (pass^3 on 12 of 12 cases), capability 5/11 (pass^3 on 1
  of 4 cases; one harness fault), run 20261027-025209. No case graduates: there is no earlier entry
  to hold pass^3 across.
- **Rows:**
  - `A behavior fix with no API change never loads cairn-docs, so a page stays stale`: now.
    `code-and-docs` failed 3/3 on main because the docs-with-code rule listed only API changes.
    #150 widens the rule to any behavior a page could describe and asks for the search, every hit
    read, and the fact-check. `code-and-docs` went from 0/3 to 2/3, and regression held at 36/36 on
    both arms (run 20261027-042904).
  - `A real session ran the docs gate without cairn-run-gate` (92480ff1): defer. The evidence is
    added to #90 instead of a new item.
  - `The rename-item-label final-search assertion fails every trial` (#87): now. Two skill wordings,
    in step A.3 and then in Checks step 1, moved it 0 of 6 while every deterministic check passed,
    so they were reverted. #151 grades the search after the repoint edits instead. The case went
    from 0 of 8 to 3 of 9, and regression held on identical overlays (run 20261027-054302). #87 is
    closed.
  - `One rename-export trial skipped the fresh fact-check`: now, folded into #150. It reproduced in
    2 of 6 trials on main, not every trial, so it got no case of its own. #150's rule names the
    `docs-fact-checker` run, and that probe dispatched it 3 of 3.
