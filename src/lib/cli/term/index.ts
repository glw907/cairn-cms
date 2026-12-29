// cairn-cms: the entry of setup's terminal screens. No command reaches it until `cairn new` ships, so
// `knip.jsonc` names it as an entry. The repo's `scripts/lab/term-screens.mjs` imports its built form.
export { openTerminal, STOPPED_CODE, type Result, type Terminal, type TerminalOptions, type TerminalStreams, type View, type Work } from './terminal.js';
export { showSignIn, type SignInCode, type SignInOptions } from './sign-in.js';
export { showChoose, type AccountChoice, type ChooseOptions, type CloudflareAccount } from './choose.js';
export { showProgress, type ProgressOptions } from './progress.js';
export { showFailure } from './failure.js';
export { showFinished, type FinishedOptions } from './finished.js';
export { showResume, type ResumeOptions } from './resume.js';
export { showSite, type SiteAnswers, type SiteOptions } from './questions.js';
export { showReview, type AccountSettings, type ReviewAnswers, type ReviewOptions } from './review.js';
export { runSequence, type DraftWork, type SequenceOptions, type Step } from './sequence.js';
export type { OldRecords } from './welcome.js';
