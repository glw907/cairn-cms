// cairn-cms: the publish-actions grammar a site declares on its adapter. Plain data only;
// `sveltekit/publish-actions.ts` validates the declared links and templates them after a publish.

/**
 * One developer-declared publish-success next-step link. `href` is a template string: `{concept}`
 *  and `{id}` are substituted with the published entry's identity at resolve time, with no URL
 *  encoding, so a callback never needs to cross the publish redirect. The entries are validated
 *  when `createCairnAdmin` builds, not when the runtime composes: an
 *  empty label or href, a label declared twice, or a `concepts` id the site does not configure
 *  throws an error naming the entry.
 * @public
 */
export interface PublishActionEntry {
  /** The link's text on the publish-success notice. */
  label: string;
  /** The link's target template; `{concept}` and `{id}` are replaced with the published entry's. */
  href: string;
  /** Restricts this link to the named concept ids; absent renders it after every concept's publish. */
  concepts?: string[];
}
