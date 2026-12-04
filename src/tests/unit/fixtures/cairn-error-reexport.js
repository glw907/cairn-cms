// A module that leaks the built CairnError constructor under another name, for the closed test.
export { CairnError as SiteFailure } from '../../../../dist/diagnostics/error.js';

/** A value beside it that is no constructor. */
export const label = 'fixture';
