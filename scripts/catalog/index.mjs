// The catalog index generator: a pure function from the previous index, the new theme and set
// records, and the kinds data to the next index. It reads no file and writes none, so the publish
// job owns every effect and this stays testable against fixtures.
import semver from 'semver';

/** The catalog schema's `format`. */
const FORMAT = 1;
const SCHEMA_URL = 'https://cairn.pub/schemas/cairn-catalog/1.json';

/**
 * A theme record: a theme's manifest plus the facts only the publish job knows.
 * @typedef {object} ThemeRecord
 * @property {Record<string, any>} theme The theme's `cairn-theme.json`.
 * @property {string} source The `sha256-` digest of the theme's folder.
 * @property {string} demo Absolute address of the hosted demo.
 * @property {{url: string, width: number, height: number}} card The grid image.
 * @property {{url: string, shows: string, width: number, height: number}[]} screenshots Hosted screenshots, the card's source first.
 */

/**
 * A set release record: a set's manifest plus the facts only the publish job knows.
 * @typedef {object} SetRecord
 * @property {Record<string, any>} set The release's `cairn-set.json`.
 * @property {string} date Release date, `YYYY-MM-DD`.
 * @property {string} url Absolute address of the archive.
 * @property {string} integrity The archive's `sha512-` digest.
 * @property {number} size The archive's size in bytes.
 */

/** @param {string} a @param {string} b newest first */
const newestFirst = (a, b) => semver.rcompare(a, b, { loose: false });

/**
 * Adds a release to a list of releases, newest first. Refuses a version already listed, because a
 * release path is written once.
 * @param {Record<string, any>[]} releases
 * @param {Record<string, any>} release
 * @param {string} what Names the owner of the list in the error.
 */
function addRelease(releases, release, what) {
  if (releases.some((r) => r.version === release.version)) {
    throw new Error(`catalog index: ${what} already has a release ${release.version}; a release is written once`);
  }
  releases.push(release);
  releases.sort((a, b) => newestFirst(a.version, b.version));
}

/** The theme fields copied from the manifest when present and dropped when absent. */
const OPTIONAL_THEME_FIELDS = ['summary', 'repository', 'fonts'];

/**
 * Drops the theme entries an index wrote before themes moved into the engine package, when each
 * entry listed its releases. Sets and every other field carry forward. The publish run reads the
 * bucket's index through this, so the first publish after the change rewrites those themes from
 * their folders.
 *
 * @param {any} index The parsed index, in either shape. Anything else comes back as it is, for
 *   the schema to refuse.
 * @returns {{ index: Record<string, any>, dropped: string[] }} A shallow copy of the index holding
 * no release-shaped theme, and the ids of the entries it dropped. The input is not changed.
 */
export function dropReleaseThemes(index) {
  const dropped = [];
  if (index === null || typeof index !== 'object' || !Array.isArray(index.themes)) return { index, dropped };
  const themes = index.themes.filter((theme) => {
    if (theme === null || typeof theme !== 'object' || !('releases' in theme)) return true;
    dropped.push(String(theme.id));
    return false;
  });
  return { index: { ...index, themes }, dropped };
}

/**
 * Builds the next index.
 *
 * A theme record replaces its theme's entry field by field, so the entry always matches the folder
 * the record was built from. A set release joins its set's `releases`, newest first by SemVer
 * precedence. A kind is listed only when a set for it has a release. Fields the previous index
 * holds that this function does not know survive, because a later format may add them.
 *
 * @param {object} input
 * @param {Record<string, any> | null} input.previous The index now published, or `null` for the first.
 * @param {(ThemeRecord | SetRecord)[]} input.releases The theme records and set releases this run adds.
 * @param {{id: string, label: string, description: string, defaultFeatures?: string[]}[]} input.kinds The kinds data, in display order. Only `id`, `label`, and `description` reach the index; a kind's `defaultFeatures` stays in the data and is dropped here.
 * @param {string} input.now The `generated` time, in UTC.
 * @returns {Record<string, any>} A new object; no input is changed.
 * @throws When a set release repeats a version, a set names a kind the kinds data lacks, a theme
 * record lacks its `source`, `demo`, `card`, or `screenshots`, or one run holds two records for a
 * theme.
 */
export function buildIndex({ previous, releases, kinds, now }) {
  const next = structuredClone(previous ?? {});
  next.$schema = SCHEMA_URL;
  next.format = FORMAT;
  next.generated = now;
  const themes = (next.themes ??= []);
  const sets = (next.sets ??= []);
  const known = new Set(kinds.map((k) => k.id));
  const seen = new Set();

  for (const record of structuredClone(releases)) {
    if ('set' in record) {
      const { kind, version, engine, notes } = record.set;
      if (!known.has(kind)) throw new Error(`catalog index: set kind "${kind}" is not in the kinds data`);
      let set = sets.find((s) => s.kind === kind);
      if (!set) sets.push((set = { kind, releases: [] }));
      addRelease(
        set.releases,
        { version, date: record.date, notes, engine, url: record.url, integrity: record.integrity, size: record.size },
        `set "${kind}"`,
      );
      continue;
    }
    const m = record.theme;
    for (const field of ['source', 'demo', 'card', 'screenshots']) {
      if (record[field] === undefined) throw new Error(`catalog index: theme "${m.id}" has no ${field}`);
    }
    if (seen.has(m.id)) throw new Error(`catalog index: theme "${m.id}" appears twice in one run`);
    seen.add(m.id);
    let theme = themes.find((t) => t.id === m.id);
    if (!theme) themes.push((theme = { id: m.id }));
    Object.assign(theme, {
      name: m.name,
      description: m.description,
      author: m.author,
      license: m.license,
      kinds: m.kinds,
      demo: record.demo,
      card: record.card,
      screenshots: record.screenshots,
      options: m.options,
      source: record.source,
    });
    for (const optional of OPTIONAL_THEME_FIELDS) {
      if (m[optional] === undefined) delete theme[optional];
      else theme[optional] = m[optional];
    }
  }

  next.kinds = kinds
    .filter((k) => sets.some((s) => s.kind === k.id && s.releases.length > 0))
    .map(({ id, label, description }) => ({ id, label, description }));
  return next;
}
