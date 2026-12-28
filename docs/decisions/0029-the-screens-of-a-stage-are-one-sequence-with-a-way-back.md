# The screens of a stage are one sequence with a way back

## Status

Accepted. Adds to 0025, which stands.

## Context

<!-- vale Google.Quotes = NO -->

Each question was a view of its own, and Review was the only place an answer changed. On 2026-12-26 Geoff
approved "Esc goes back a question and keeps your answers". GOV.UK's question pages put a Back link on every
question.

<!-- vale Google.Quotes = YES -->

## Decision

Options: (1) keep Review as the only way back, the plainest; (2) a loop that handles Esc in
each caller; (3) one runner, `runSequence`, that draws the steps of a stage as one view and holds the answers.

We pick 3. Esc goes to the step before, with every answer kept. A changed answer drops what depended on it, by
Review's rule. A skipped step is skipped going back. Esc never leaves a stage: Welcome and the site questions
are one sequence, and the account choices of `setup-live` are another. The sign-in, Progress, and the endings
have no Esc.

## Consequences

It costs one module and a rule for each new stage. Undoing it means a loop in each caller, which
loses Back. `showSite` replaces `showWelcome` and `showQuestions`. `format-back` row 1 holds the behavior.
