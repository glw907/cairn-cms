// cairn-cms: the site's route param matchers. `src/params.ts` re-exports `paramMatchers` as
// `params`. The router runs them in the browser too, so this module imports nothing from the site.
import { defineParams } from '@sveltejs/kit/params';

/**
 * The param matchers every stock route reads. `md` matches a rest segment that ends in `.md`, so
 * `(site)/[...path=md]` claims only an entry's raw-markdown twin and the `(site)/[...path]`
 * catch-all keeps every other address.
 * @beta
 */
export const paramMatchers = defineParams({
  md: (param) => (param.endsWith('.md') ? param : undefined),
});
