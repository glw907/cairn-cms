// The theme's one date format, the long form its archive rows and its lead print.
const LONG_DATE = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' });

/**
 * Format an ISO `YYYY-MM-DD` date in full, such as "October 4, 2026". The date reads in UTC, so a
 * build in any time zone prints the same day.
 * @beta
 */
export function formatLongDate(iso: string): string {
  return LONG_DATE.format(new Date(iso));
}
