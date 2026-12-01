import { describe, it, expect } from 'vitest';
import { condition, CairnError } from '../../lib/diagnostics/index.js';

describe('diagnostics barrel', () => {
  it('re-exports the registry helpers and CairnError', () => {
    expect(typeof condition).toBe('function');
    expect(new CairnError('edge.https-not-forced')).toBeInstanceOf(CairnError);
  });
});
