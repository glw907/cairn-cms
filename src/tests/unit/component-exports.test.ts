import { describe, it, expect } from 'vitest';
import * as cairn from '../../lib/index.js';

describe('component grammar exports', () => {
  it('exposes defineBlock from the root barrel', () => {
    expect(typeof cairn.defineBlock).toBe('function');
  });

  it('omits the component-grammar and insert helpers from the root barrel but keeps them reachable from their modules', async () => {
    for (const name of ['serializeComponent', 'parseComponent', 'validateComponent']) {
      expect(name in cairn).toBe(false);
    }
    const grammar = await import('../../lib/render/component-grammar.js');
    const validate = await import('../../lib/render/component-validate.js');
    expect(typeof grammar.serializeComponent).toBe('function');
    expect(typeof grammar.parseComponent).toBe('function');
    expect(typeof validate.validateComponent).toBe('function');
  });
});
