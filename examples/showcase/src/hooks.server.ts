import { createAuthGuard } from '@glw907/cairn-cms/sveltekit';
import type { Handle } from '@sveltejs/kit/hooks';
import { devBackendOptIn } from '#chassis/dev-gate.js';
// cairn-template:exclude-start
import { devBackendContent } from '#chassis/dev-gate.js';
// cairn-template:exclude-end
import { runtime } from '#chassis/cairn.server.js';

// createSectionAction's session and CSRF refusals (see the SvelteKit reference's "Refusal channels")
// throw SvelteKit's redirect()/error(), which SvelteKit renders correctly with no site
// mapping. SvelteKit's default handleError (a console.error of every server error) covers
// everything else, so this file declares no handleError hook.

// The dev backend activates only behind __CAIRN_DEV_BUILD__, the Vite define this branch reads
// directly (see #chassis/dev-gate.ts): a default `npm run build` substitutes `false` here, so
// Rollup drops this branch and its dynamic import, keeping the dev package out of the deployable
// Worker (the e2e workflow greps `wrangler deploy --dry-run` output to prove it). The package is a
// devDependency; a build without the flag never reaches it, and a flagged build is never deployed.
// The engine guard carries a fail-closed tripwire if the flag is ever set in a deployed runtime.
//
// The import runs on the first request, never at the top level: adapter-cloudflare 9 deploys the
// Worker unbundled, and workerd never settles a top-level `await import()`, so a top-level form
// answers every request with "Top-level await in module is unsettled".
let handle: Handle;
if (__CAIRN_DEV_BUILD__ && devBackendOptIn()) {
  // The promise is cached, never the handle, so concurrent first requests share one dev backend
  // and its in-memory stores.
  let devHandle: Promise<Handle> | undefined;
  handle = async (input) => {
    devHandle ??= import('@glw907/cairn-cms-dev').then(({ devBackendHandle }) =>
      devBackendHandle({
        runtime,
        // cairn-template:exclude-start
        // This example site serves the package's seeded fixtures (or an empty site when
        // `CAIRN_DEV_CONTENT` is `empty`, for the first-run screens): its e2e runs under
        // `wrangler dev`, whose workerd cannot read the working tree, and its specs assert the
        // fixture content. A new site takes the default, which serves its content from the
        // working tree.
        content: devBackendContent(),
        // cairn-template:exclude-end
      }),
    );
    return (await devHandle)(input);
  };
} else {
  handle = createAuthGuard({ runtime });
}

export { handle };
