// The showcase's `(site)` group layout loader, a fixture for the preview leak-sentinel e2e
// (`preview.spec.ts`). A made site has no such layout.

/**
 * Return a fixed sentinel value the preview e2e looks for in a preview page's payload.
 * @remarks
 * A parent layout load runs on every route under it, the preview route included, with no session
 * and no route-specific gate. SvelteKit serializes its data into the page payload the same way it
 * does for any other load in the chain, so this value reaches an anonymous preview holder exactly
 * as it reaches a public visitor. It carries no secret. It exists so the e2e can assert what a group
 * layout legitimately exports to a preview page's payload, the documented boundary a site with
 * privileged layout data must mind (branch on the route, or mount preview in a sibling group).
 */
export function load(): { siteLayoutSentinel: string } {
  return { siteLayoutSentinel: 'cairn-showcase-site-layout' };
}
