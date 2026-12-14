// The catalog file's contract: its schema refuses the shapes a reader cannot show, and the index
// generator turns the previous index plus new theme and set records into the next one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import Ajv2020 from 'ajv/dist/2020.js';
import { repoRoot } from '../repo-root.mjs';
import { buildIndex, dropReleaseThemes } from './index.mjs';

const ROOT = repoRoot(import.meta.url);
const read = (rel) => JSON.parse(readFileSync(path.join(ROOT, rel), 'utf8'));
const schema = read('schema/cairn-catalog-1.schema.json');
const { kinds: KINDS } = read('definitions/kinds.json');
const example = read('scripts/catalog/fixtures/index/gallery-example.json');
// A copy of the catalog's live index.json from before themes moved into the engine package.
const live = read('scripts/catalog/fixtures/index/live-release-shaped.json');

const validate = new Ajv2020({ allErrors: true }).compile(schema);
const clone = (value) => structuredClone(value);
const errorsOf = (doc) => (validate(doc) ? [] : validate.errors.map((e) => `${e.instancePath} ${e.message}`));

test('the schema has the published id and draft', () => {
  assert.equal(schema.$id, 'https://cairn.pub/schemas/cairn-catalog/1.json');
  assert.equal(schema.$schema, 'https://json-schema.org/draft/2020-12/schema');
});

test('the gallery example file validates', () => {
  assert.deepEqual(errorsOf(example), []);
});

test('an index with no kinds and no sets validates, as the first catalog does', () => {
  const doc = clone(example);
  doc.kinds = [];
  doc.sets = [];
  assert.deepEqual(errorsOf(doc), []);
});

/** Each case edits the example into a shape the schema must refuse. */
const refused = {
  'a theme with no demo': (d) => delete d.themes[0].demo,
  'a theme with no card': (d) => delete d.themes[0].card,
  'a theme with no screenshot': (d) => (d.themes[0].screenshots = []),
  'a theme with no screenshots field': (d) => delete d.themes[0].screenshots,
  'a theme with no options': (d) => delete d.themes[0].options,
  'a theme with no source': (d) => delete d.themes[0].source,
  'a source that is not sha256': (d) => (d.themes[0].source = `sha512-${'A'.repeat(86)}==`),
  'a set release with no notes': (d) => delete d.sets[0].releases[0].notes,
  'a relative set archive URL': (d) => (d.sets[0].releases[0].url = '/sets/blog/1.0.0.tgz'),
  'a relative demo URL': (d) => (d.themes[0].demo = 'demo-survey.cairn.pub/'),
  'a relative screenshot URL': (d) => (d.themes[0].screenshots[0].url = 'light.png'),
  'a relative card URL': (d) => (d.themes[0].card.url = './card.webp'),
  'a screenshot with no width': (d) => delete d.themes[0].screenshots[0].width,
  'a screenshot with no height': (d) => delete d.themes[0].screenshots[0].height,
  'a screenshot with no shows': (d) => delete d.themes[0].screenshots[0].shows,
  'a card with no width': (d) => delete d.themes[0].card.width,
  'a set release with no integrity': (d) => delete d.sets[0].releases[0].integrity,
  'an integrity that is not sha512': (d) => (d.sets[0].releases[0].integrity = 'sha256-abc'),
  'a set with no releases': (d) => (d.sets[0].releases = []),
  'an engine range of an unlisted form': (d) => (d.sets[0].releases[0].engine = '^1.0.0'),
  'a theme with one kind twice': (d) => (d.themes[0].kinds = ['blog', 'blog']),
  'a theme with an unknown kind': (d) => (d.themes[0].kinds = ['shop']),
  'a format that is not an integer': (d) => (d.format = '1'),
  'a missing format': (d) => delete d.format,
  'a set with no kind': (d) => delete d.sets[0].kind,
};
for (const [name, edit] of Object.entries(refused)) {
  test(`the schema refuses ${name}`, () => {
    const doc = clone(example);
    edit(doc);
    assert.notDeepEqual(errorsOf(doc), []);
  });
}

test('the schema ignores fields it does not know, so a later field never breaks an old reader', () => {
  const doc = clone(example);
  doc.extra = 1;
  doc.themes[0].extra = 1;
  doc.sets[0].releases[0].extra = 1;
  assert.deepEqual(errorsOf(doc), []);
});

test('the schema refuses the live release-shaped index until its theme entries are dropped', () => {
  assert.notDeepEqual(errorsOf(live), []);
  const { index, dropped } = dropReleaseThemes(live);
  assert.deepEqual(errorsOf(index), []);
  assert.deepEqual(dropped, ['waymark', 'pennant']);
  assert.deepEqual(index.themes, []);
  assert.deepEqual(index.sets, live.sets);
  assert.deepEqual(index.kinds, live.kinds);
  assert.equal(index.generated, live.generated);
});

test('dropping release-shaped themes keeps gallery-shaped ones and changes no input', () => {
  const doc = clone(example);
  doc.themes.push(clone(live.themes[0]));
  const before = clone(doc);
  const { index, dropped } = dropReleaseThemes(doc);
  assert.deepEqual(dropped, ['waymark']);
  assert.deepEqual(index.themes, example.themes);
  assert.deepEqual(doc, before);
});

// ---- the generator ----

const digest = (ch) => `sha512-${ch.repeat(86)}==`;
const source = (ch) => `sha256-${ch.repeat(43)}=`;
const base = 'https://catalog.cairn.pub';

/** A theme manifest, with only the fields the index reads besides its version and notes. */
function manifest(over = {}) {
  return {
    id: 'survey',
    name: 'Survey',
    description: 'One line an owner sees at setup.',
    summary: 'A few sentences for a catalog page.',
    version: '1.0.0',
    notes: 'Notes.',
    engine: '>=0.99.0-0',
    kinds: ['blog'],
    repository: 'https://github.com/glw907/cairn-cms',
    license: 'MIT',
    author: { name: 'glw907', url: 'https://github.com/glw907' },
    contract: 1,
    colorModes: { light: 'light', dark: 'dark' },
    options: [],
    ...over,
  };
}

/** The hosting facts the publish job adds to a theme, under the folder digest `ch` stands for. */
function themeRecord(ch = 'C', over = {}) {
  const dir = `${base}/themes/survey/${ch.repeat(64).toLowerCase()}`;
  return {
    theme: manifest(),
    source: source(ch),
    demo: 'https://demo-survey.cairn.pub/',
    card: { url: `${dir}/card.webp`, width: 720, height: 480 },
    screenshots: [{ url: `${dir}/light.png`, shows: 'Home page, light', width: 1440, height: 960 }],
    ...over,
  };
}

function setRecord(kind, version, over = {}) {
  return {
    set: { kind, version, engine: '>=0.99.0-0', notes: `Set notes ${version}.`, license: 'MIT', images: [] },
    date: '2026-12-01',
    url: `${base}/sets/${kind}/${version}.tgz`,
    integrity: digest('D'),
    size: 2000,
    ...over,
  };
}

const NOW = '2026-12-01T10:00:00Z';
const previous = () => {
  const doc = clone(example);
  doc.kinds = [];
  doc.sets = [];
  return doc;
};
const build = (args) => buildIndex({ kinds: KINDS, now: NOW, previous: null, releases: [], ...args });

test('the generator makes a valid first index from no previous index and no releases', () => {
  const next = build({});
  assert.deepEqual(errorsOf(next), []);
  assert.deepEqual(next.themes, []);
  assert.deepEqual(next.sets, []);
  assert.deepEqual(next.kinds, []);
  assert.equal(next.generated, NOW);
  assert.equal(next.format, 1);
});

test('a first theme record builds a valid gallery entry with no releases', () => {
  const next = build({ releases: [themeRecord()] });
  assert.deepEqual(errorsOf(next), []);
  const [theme] = next.themes;
  assert.equal(theme.id, 'survey');
  assert.equal(theme.demo, 'https://demo-survey.cairn.pub/');
  assert.equal(theme.card.width, 720);
  assert.equal(theme.source, source('C'));
  assert.equal(theme.screenshots[0].shows, 'Home page, light');
  assert.deepEqual(theme.options, []);
  assert.deepEqual(theme.kinds, ['blog']);
  for (const gone of ['releases', 'version', 'notes', 'engine', 'contract', 'colorModes']) assert.equal(gone in theme, false, gone);
});

test('a theme record for a listed theme replaces its entry from the new folder', () => {
  const next = build({
    previous: previous(),
    releases: [
      themeRecord('E', {
        theme: manifest({ name: 'Survey Two', description: 'A newer line.', kinds: ['blog', 'docs'] }),
      }),
    ],
  });
  assert.deepEqual(errorsOf(next), []);
  assert.equal(next.themes.length, 1);
  const [theme] = next.themes;
  assert.equal(theme.name, 'Survey Two');
  assert.equal(theme.description, 'A newer line.');
  assert.deepEqual(theme.kinds, ['blog', 'docs']);
  assert.equal(theme.source, source('E'));
  assert.equal(theme.card.url, `${base}/themes/survey/${'e'.repeat(64)}/card.webp`);
  assert.equal(theme.screenshots.length, 1);
});

test('a theme record drops the optional fields its manifest no longer carries', () => {
  const next = build({
    previous: previous(),
    releases: [themeRecord('E', { theme: manifest({ summary: undefined, repository: undefined }) })],
  });
  const [theme] = next.themes;
  for (const gone of ['summary', 'repository', 'fonts']) assert.equal(gone in theme, false, gone);
  assert.deepEqual(errorsOf(next), []);
});

test('two records for one theme in one run are refused', () => {
  assert.throws(() => build({ releases: [themeRecord('C'), themeRecord('E')] }), /survey.*twice/);
});

test('set releases sort by SemVer precedence, not by string order or arrival order', () => {
  const next = build({ releases: ['1.2.0', '1.10.0', '1.9.0', '1.10.0-rc.1'].map((v) => setRecord('blog', v)) });
  assert.deepEqual(next.sets[0].releases.map((r) => r.version), ['1.10.0', '1.10.0-rc.1', '1.9.0', '1.2.0']);
});

test('a set release already in the index is refused, since a release path is written once', () => {
  assert.throws(() => build({ previous: clone(example), releases: [setRecord('blog', '1.0.0')] }), /1\.0\.0/);
});

test('a set release for blog makes the blog kind appear and no other', () => {
  const next = build({ releases: [themeRecord(), setRecord('blog', '1.0.0')] });
  assert.deepEqual(errorsOf(next), []);
  const { id, label, description } = KINDS[0];
  assert.deepEqual(next.kinds, [{ id, label, description }]);
  assert.deepEqual(next.sets.map((s) => s.kind), ['blog']);
  assert.equal(next.sets[0].releases[0].url, `${base}/sets/blog/1.0.0.tgz`);
  assert.equal(next.sets[0].releases[0].notes, 'Set notes 1.0.0.');
  assert.equal('contract' in next.sets[0].releases[0], false);
});

test('a theme with five kinds is accepted', () => {
  const doc = clone(example);
  doc.themes[0].kinds = KINDS.map((k) => k.id).slice(0, 5);
  assert.equal(doc.themes[0].kinds.length, 5);
  assert.deepEqual(errorsOf(doc), []);
});

test('a kind carrying defaultFeatures yields none in the index', () => {
  const kinds = KINDS.map((k) => ({ ...k, defaultFeatures: ['x'] }));
  const next = build({ kinds, releases: [themeRecord(), setRecord('blog', '1.0.0')] });
  assert.deepEqual(errorsOf(next), []);
  assert.equal(next.kinds.length, 1);
  assert.deepEqual(Object.keys(next.kinds[0]), ['id', 'label', 'description']);
});

test('kinds follow the kinds data order, and only kinds with a set release appear', () => {
  const next = build({ releases: [setRecord('docs', '1.0.0'), setRecord('blog', '1.0.0'), setRecord('docs', '1.1.0')] });
  assert.deepEqual(next.kinds.map((k) => k.id), ['blog', 'docs']);
  assert.deepEqual(next.sets.find((s) => s.kind === 'docs').releases.map((r) => r.version), ['1.1.0', '1.0.0']);
});

test('a set release for a kind the kinds data lacks is refused', () => {
  assert.throws(() => build({ releases: [setRecord('shop', '1.0.0')] }), /shop/);
});

test('a previous set keeps its kind listed with no new set release', () => {
  const first = build({ releases: [setRecord('blog', '1.0.0')] });
  const next = build({ previous: first, releases: [themeRecord()] });
  assert.deepEqual(next.kinds.map((k) => k.id), ['blog']);
});

test('unknown fields in the previous index survive, at every level', () => {
  const prev = clone(example);
  prev.futureTop = { keep: true };
  prev.themes[0].futureTheme = 'keep';
  prev.sets[0].releases[0].futureRelease = 7;
  const next = build({ previous: prev, releases: [themeRecord('E'), setRecord('blog', '1.1.0')] });
  assert.deepEqual(next.futureTop, { keep: true });
  assert.equal(next.themes[0].futureTheme, 'keep');
  assert.equal(next.sets[0].releases.find((r) => r.version === '1.0.0').futureRelease, 7);
});

test('the generator does not change its inputs', () => {
  const prev = previous();
  const before = clone(prev);
  const records = [themeRecord('E')];
  const recordsBefore = clone(records);
  build({ previous: prev, releases: records });
  assert.deepEqual(prev, before);
  assert.deepEqual(records, recordsBefore);
});

test('the generator copies fonts from the manifest', () => {
  const fonts = [{ name: 'Figtree', license: 'OFL-1.1', source: 'https://fontsource.org/fonts/figtree', files: ['fonts/a.woff2'] }];
  const next = build({ releases: [themeRecord('C', { theme: manifest({ fonts }) })] });
  assert.deepEqual(next.themes[0].fonts, fonts);
});

test('a theme record without a source, demo, card, or screenshot is refused before an index is written', () => {
  for (const key of ['source', 'demo', 'card', 'screenshots']) {
    const record = themeRecord();
    delete record[key];
    assert.throws(() => build({ releases: [record] }), new RegExp(key));
  }
});
