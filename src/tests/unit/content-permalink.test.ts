import { describe, it, expect } from 'vitest';
import { resolvePermalink } from '../../lib/content/url-policy.js';
import type { ConceptDescriptor } from '../../lib/content/types.js';
import { defineFieldset } from '../../lib/content/fieldset.js';
import { routingRule } from '../helpers/routing.js';

const base: Omit<ConceptDescriptor, 'permalink'> = {
  id: 'posts', label: 'Posts', singular: 'Posts', dir: 'd', datePrefix: 'day',
  routing: routingRule({ dated: true }),
  fields: [], schema: defineFieldset({}), summaryFields: [], validate: () => ({ ok: true, data: {} }),
};
const desc = (permalink: string): ConceptDescriptor => ({ ...base, permalink });

describe('resolvePermalink', () => {
  it('resolves :slug to the derived slug, not the id', () => {
    const url = resolvePermalink(desc('/:year/:month/:day/:slug'), {
      id: '2026-05-31-snowball', slug: 'snowball', date: '2026-05-31',
    });
    expect(url).toBe('/2026/05/31/snowball');
  });
  it('resolves a flat pattern to the slug', () => {
    expect(resolvePermalink(desc('/:slug'), { id: 'about', slug: 'about' })).toBe('/about');
  });
  it('throws when a date token has no date', () => {
    expect(() => resolvePermalink(desc('/:year/:slug'), { id: 'x', slug: 'x' })).toThrow();
  });
  it('throws on an unknown token', () => {
    expect(() => resolvePermalink(desc('/:nope'), { id: 'x', slug: 'x' })).toThrow(/:slug, :year, :month, :day/);
  });
});
