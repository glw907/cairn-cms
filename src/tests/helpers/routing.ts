// cairn-cms: the one builder for the routing record every test hand-builds. A test states only the
// flag that makes it different, so a new member of `RoutingRule` lands in this default, not in each
// of the tests that build a record.
import type { RoutingRule } from '../../lib/content/types.js';

/**
 * Build a routing record. The default is a routable, undated page, the shape most tests want.
 * @param overrides - the members that differ from the default
 * @returns a complete routing record
 */
export function routingRule(overrides: Partial<RoutingRule> = {}): RoutingRule {
  return { routable: true, dated: false, siteServed: false, ...overrides };
}
