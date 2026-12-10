import { describe, it, expect } from 'vitest';
import { resolveRouting } from '../../lib/content/concepts.js';
import { routingRule } from '../helpers/routing.js';

describe('resolveRouting', () => {
  it('expands the named shorthands to the exact rules and defaults to page', () => {
    expect(resolveRouting('dated', 'posts')).toEqual(routingRule({ dated: true }));
    expect(resolveRouting('page', 'posts')).toEqual(routingRule());
    expect(resolveRouting('embedded', 'posts')).toEqual(routingRule({ routable: false }));
    expect(resolveRouting('custom', 'events')).toEqual(routingRule({ siteServed: true }));
    expect(resolveRouting(undefined, 'posts')).toEqual(routingRule());
  });

  // Surface-pruning Task 5: RoutingRule left ConceptConfig.routing's public type, so resolveRouting
  // no longer accepts an explicit rule; only the named shorthands (or undefined) typecheck.
  // The runtime guard added alongside also throws if a cast forces an object through.
  it('rejects an explicit rule at compile time, and throws if a cast forces it through at runtime', () => {
    expect(() => {
      // @ts-expect-error routing accepts only the 'dated' | 'page' | 'embedded' | 'custom' shorthand now
      resolveRouting(routingRule({ dated: true }), 'posts');
    }).toThrow('cairn: concept "posts" routing "[object Object]" must be one of dated, page, embedded, custom');
  });

  it('rejects the retired feed value at runtime and at compile time', () => {
    expect(() => resolveRouting('feed' as never, 'posts')).toThrow( // idioms-allow: as-never  feeds the runtime guard the retired routing value
      'must be one of dated, page, embedded, custom',
    );
    const stale = 'feed' as const;
    expect(() => {
      // @ts-expect-error 'feed' was renamed to 'dated'
      resolveRouting(stale, 'posts');
    }).toThrow('must be one of dated, page, embedded, custom');
  });

  // Defense in depth: an untyped caller (or a value that survived a cast) can still hand
  // resolveRouting a defined-but-unrecognized string. That must fail loudly, the same way
  // parseSiteConfig's unknown-key check does, rather than silently falling through.
  it('throws on a defined-but-unrecognized routing value, naming the concept and the valid shorthands', () => {
    expect(() => resolveRouting('feeds' as never, 'posts')).toThrow( // idioms-allow: as-never  feeds the runtime guard a defined-but-unrecognized routing value
      'cairn: concept "posts" routing "feeds" must be one of dated, page, embedded, custom',
    );
  });
});
