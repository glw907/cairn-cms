import { describe, it, expect } from 'vitest';
import { defineBlock } from '../../lib/render/registry.js';
import { fields } from '../../lib/content/fields.js';
import type { Element } from 'hast';

const build = (): Element => ({ type: 'element', tagName: 'div', properties: {}, children: [] });

describe('defineBlock', () => {
  it('builds an attributeSchema and returns the def', () => {
    const def = defineBlock({
      name: 'callout', label: 'Callout', description: '', build,
      attributes: { tone: fields.select({ label: 'Tone', required: true, options: ['note', 'tip'] }) },
    });
    expect(def.attributeSchema.validate({}, '').ok).toBe(false); // tone required
    expect(def.attributeSchema.validate({ tone: 'note' }, '').ok).toBe(true);
  });
  it('rejects a non-scalar attribute type at declaration', () => {
    expect(() => defineBlock({
      name: 'bad', label: 'Bad', description: '', build,
      attributes: { hero: fields.image({ label: 'Hero' }) },
    })).toThrow(/single-value scalar/);
  });
  it('routes the block validate hook through the schema', () => {
    const def = defineBlock({
      name: 'range', label: 'Range', description: '', build,
      attributes: { min: fields.number({ label: 'Min' }), max: fields.number({ label: 'Max' }) },
      validate: (a) => (Number(a.max) < Number(a.min) ? { max: 'Max below min.' } : undefined),
    });
    const r = def.attributeSchema.validate({ min: 5, max: 2 }, '');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.max).toBe('Max below min.');
  });
});
