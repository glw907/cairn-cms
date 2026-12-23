import { afterEach, describe, expect, it } from 'vitest';
import { formatLongDate } from '../../../lib/themes/survey/date.js';

describe('formatLongDate', () => {
  const zone = process.env.TZ;
  afterEach(() => {
    if (zone === undefined) delete process.env.TZ;
    else process.env.TZ = zone;
  });

  // West of Greenwich, a date read in local time prints the day before.
  it('prints the long date in UTC', () => {
    process.env.TZ = 'America/Anchorage';
    expect(new Date('2026-10-04').getDate()).toBe(3);
    expect(formatLongDate('2026-10-04')).toBe('October 4, 2026');
  });
});
