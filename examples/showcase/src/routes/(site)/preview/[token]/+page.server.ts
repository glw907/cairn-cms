// The reference preview mount every consumer copies. It lives INSIDE the `(site)` layout group
// deliberately: the group's layout carries the theme stylesheets and chrome
// (`(site)/+layout.svelte`), and mounting outside it would render the page unstyled. `loadPreview`
// takes the SAME `publicRoutesConfig` object `(site)/[...path]/+page.server.ts` composes its public
// routes from, so a site can never wire the preview page to a different rendering config than its
// public pages by editing one copy and forgetting the other.
import type { PageServerLoad } from './$types';
import { loadPreview } from '@glw907/cairn-cms/sveltekit';
import { runtime } from '#chassis/cairn.server.js';
import { publicRoutesConfig } from '@glw907/cairn-cms/stock/public-routes';
import { withReferences } from '@glw907/cairn-cms/stock/entry-data';
import { site } from '@glw907/cairn-cms/stock/site';
import { buildHomeData } from '@glw907/cairn-cms/stock/home';

// REQUIRED: a preview link is a bearer credential (whoever holds the URL can read the draft with no
// session). Prerendering this route would bake a token into a static asset every build ships;
// loadPreview itself throws a descriptive build-time error if this line is ever dropped, but the
// line stays the documented, load-bearing default rather than relying on that backstop alone.
export const prerender = false;

// The `home` page previews the way `/` renders it, with the news list set into its body. The list
// reads the published index, never the preview backend, so a preview link shows no other draft. It
// is attached only after loadPreview has verified the token, so a refusal stays a refusal.
export const load: PageServerLoad = async (event) => {
  const data = await loadPreview(event, { runtime, publicRoutes: publicRoutesConfig }).then(
    withReferences,
  );
  if (data.concept !== 'pages' || data.entry.id !== 'home') return data;
  return { ...data, home: buildHomeData(data.html, site.concept('posts')?.all() ?? []) };
};
