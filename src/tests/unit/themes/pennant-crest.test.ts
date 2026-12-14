import { describe, expect, it } from 'vitest';
import { crestInitials } from '../../../lib/themes/pennant/crest.js';

describe('crestInitials', () => {
  for (const [name, initials] of [
    ['The Turnagain Geographic Society', 'TGS'],
    ['Anchorage FC', 'AF'],
    ['4321', ''],
  ]) {
    it(`reads "${initials}" from the crest of "${name}"`, () => {
      expect(crestInitials(name)).toBe(initials);
    });
  }
});
