// cairn-cms: the one date format the stock pages show. Every dated surface (an archive row, an
// article's meta line, the home page's lead) formats through `formatDate`, so a reader never sees
// two date shapes on one site.
const DATE_FORMAT = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

/**
 * Format an ISO `YYYY-MM-DD` date as the stock pages' short label, such as "9 Jul 2026". The date
 * reads in UTC, so a build in any time zone prints the same day.
 * @beta
 */
export function formatDate(iso: string): string {
  return DATE_FORMAT.format(new Date(iso));
}
