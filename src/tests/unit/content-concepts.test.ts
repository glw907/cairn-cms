import { describe, it, expect } from 'vitest';
import { defineConcept, normalizeConcepts, findConcept, RESERVED_VIEW_IDS } from '../../lib/content/concepts.js';
import { parseAdminPath } from '../../lib/sveltekit/admin-dispatch.js';
import { composeRuntime } from '../../lib/site/compose.js';
import { buildSiteDescriptors } from '../../lib/delivery/site-descriptors.js';
import type { ConceptConfig } from '../../lib/content/types.js';
import { fields } from '../../lib/content/fields.js';
import { testAdapter, testSiteConfig } from './_content-fixture.js';
import { createRenderer } from '../../lib/render/pipeline.js';
import type { CairnError } from '../../lib/diagnostics/error.js';
import { routingRule } from '../helpers/routing.js';

describe('normalizeConcepts', () => {
  it('normalizes the declared concepts in declaration order', () => {
    const descriptors = normalizeConcepts(testAdapter.content);
    expect(descriptors.map((c) => c.id)).toEqual(['posts', 'pages']);
  });

  it('defaults the label from the id, and honors an explicit label', () => {
    const descriptors = normalizeConcepts(testAdapter.content);
    expect(descriptors.find((c) => c.id === 'posts')?.label).toBe('Posts');
    expect(descriptors.find((c) => c.id === 'pages')?.label).toBe('Site Pages');
  });

  it('resolves a declared routing shorthand: a feed concept is a dated feed entry, a page is plain', () => {
    const descriptors = normalizeConcepts(testAdapter.content);
    expect(descriptors.find((c) => c.id === 'posts')?.routing).toEqual(routingRule({ dated: true }));
    expect(descriptors.find((c) => c.id === 'pages')?.routing).toEqual(routingRule());
  });

  it('produces byte-identical routing through composeRuntime and buildSiteDescriptors for one shorthand', () => {
    const runtime = composeRuntime({ adapter: testAdapter, siteConfig: testSiteConfig });
    const delivery = buildSiteDescriptors(testAdapter);
    const fromRuntime = runtime.concepts.find((c) => c.id === 'posts')?.routing;
    const fromDelivery = delivery.find((c) => c.id === 'posts')?.routing;
    expect(fromRuntime).toEqual(routingRule({ dated: true }));
    expect(fromDelivery).toEqual(fromRuntime);
  });

  it('skips an undeclared concept', () => {
    const descriptors = normalizeConcepts({ posts: testAdapter.content.posts, pages: undefined });
    expect(descriptors.map((c) => c.id)).toEqual(['posts']);
  });

  it('derives the fields array as named descriptors from the fieldset record', () => {
    const [posts] = normalizeConcepts(testAdapter.content);
    expect(posts.fields.map((f) => f.name)).toEqual(['title', 'date', 'description', 'tags', 'draft']);
    const title = posts.fields[0];
    expect(title).toMatchObject({ name: 'title', type: 'text', label: 'Title', required: true });
  });

  it('carries the source fieldset through onto the descriptor', () => {
    const [posts] = normalizeConcepts(testAdapter.content);
    expect(posts.schema.fields).toBe(testAdapter.content.posts?.fields);
  });

  // Seam 1 contract: a third concept attaches by adding one key under `content` and declaring its own
  // routing, with no reshape of the normalizer.
  it('attaches a Fragments concept additively without reshaping the contract', () => {
    const fragments: ConceptConfig = {
      dir: 'src/content/fragments',
      routing: 'embedded',
      fields: { title: fields.text({ label: 'Title' }) },
    };
    const descriptors = normalizeConcepts({ ...testAdapter.content, fragments });

    expect(descriptors.map((c) => c.id)).toEqual(['posts', 'pages', 'fragments']);
    expect(descriptors.find((c) => c.id === 'fragments')?.routing.routable).toBe(false);
    // The existing concepts are untouched.
    expect(descriptors.find((c) => c.id === 'posts')?.routing.dated).toBe(true);
  });

  // The fragments key is reserved: its body is resolved in-process by the include directive
  // (Task 3), never served as a public page, so any routing shorthand other than 'embedded'
  // (including the 'page' default) is a construction-time mistake, not a valid site.
  it.each([
    ['dated', { routing: 'dated' as const }],
    ['page', { routing: 'page' as const }],
    ['omitted', {}],
  ])('throws when the fragments key declares routing %s instead of embedded', (_label, extra) => {
    expect(() =>
      normalizeConcepts({
        fragments: {
          dir: 'src/content/fragments',
          fields: { title: fields.text({ label: 'Title' }) },
          ...extra,
        },
      }),
    ).toThrow(
      'cairn: concept "fragments" requires routing: \'embedded\' (the include directive resolves against it)',
    );
  });

  // Surface-pruning Task 5: RoutingRule left ConceptConfig's public surface, so an object-form
  // routing value is a compile-time error even though the same shape still normalizes internally
  // (ConceptDescriptor.routing stays a RoutingRule).
  it('rejects an object-form routing value on ConceptConfig at compile time', () => {
    const objectRouting: ConceptConfig = {
      dir: 'src/content/fragments',
      // @ts-expect-error routing accepts only the 'dated' | 'page' | 'embedded' | 'custom' shorthand now
      routing: routingRule({ routable: false }),
      fields: { title: fields.text({ label: 'Title' }) },
    };
    expect(objectRouting.dir).toBe('src/content/fragments');
  });
});

const cfg = { dir: 'd', fields: {} };

describe('normalizeConcepts URL policy', () => {
  it('defaults permalink and datePrefix when the concept declares no policy', () => {
    const [posts] = normalizeConcepts({ posts: cfg });
    expect(posts.permalink).toBe('/posts/:slug');
    expect(posts.datePrefix).toBe('day');
  });
  it('defaults pages to a root permalink', () => {
    const [pages] = normalizeConcepts({ pages: cfg });
    expect(pages.permalink).toBe('/:slug');
  });
  it('takes permalink and datePrefix from the concept declaration', () => {
    const [posts] = normalizeConcepts({
      posts: {
        ...cfg,
        routing: 'dated',
        permalink: '/:year/:month/:slug',
        datePrefix: 'month',
        fields: { date: fields.date({ label: 'Date' }) },
      },
    });
    expect(posts.permalink).toBe('/:year/:month/:slug');
    expect(posts.datePrefix).toBe('month');
  });

  it('throws when a date-token permalink declares no date field', () => {
    expect(() =>
      normalizeConcepts({
        posts: {
          dir: 'p',
          routing: 'dated',
          permalink: '/:year/:month/:slug',
          datePrefix: 'month',
          fields: { title: fields.text({ label: 'Title' }) },
        },
      }),
    ).toThrow(
      'cairn: concept "posts" permalink "/:year/:month/:slug" uses a date token, so it must declare a field named "date" of type "date"',
    );
  });

  it('throws when the declared "date" field is not type date', () => {
    expect(() =>
      normalizeConcepts({
        posts: {
          dir: 'p',
          routing: 'dated',
          permalink: '/:year/:month/:slug',
          datePrefix: 'month',
          fields: { title: fields.text({ label: 'Title' }), date: fields.text({ label: 'Date' }) },
        },
      }),
    ).toThrow(
      'cairn: concept "posts" permalink "/:year/:month/:slug" uses a date token, so it must declare a field named "date" of type "date"',
    );
  });

  it('forces required: true on the declared date field for a date-token permalink', () => {
    const [posts] = normalizeConcepts({
      posts: {
        dir: 'p',
        routing: 'dated',
        permalink: '/:year/:month/:slug',
        datePrefix: 'month',
        fields: { title: fields.text({ label: 'Title' }), date: fields.date({ label: 'Date' }) },
      },
    });
    const dateField = posts.fields.find((f) => f.name === 'date');
    expect(dateField?.required).toBe(true);
    // The validator enforces it too: an empty date fails the save.
    expect(posts.validate({ title: 'Hi' }, 'body').ok).toBe(false);
  });

  it('leaves a dated concept whose permalink carries no date token with its declared optional date', () => {
    const [posts] = normalizeConcepts({
      posts: {
        dir: 'p',
        routing: 'dated', // dated, default permalink /posts/:slug carries no date token
        fields: { title: fields.text({ label: 'Title' }), date: fields.date({ label: 'Date' }) },
      },
    });
    const dateField = posts.fields.find((f) => f.name === 'date');
    expect(dateField?.required).toBeUndefined();
    expect(posts.validate({ title: 'Hi' }, 'body').ok).toBe(true);
  });

  // normalizeConcepts keeps its own validateUrlPolicy call (defense-in-depth beside defineConcept), so a
  // bad concept-declared permalink still fails here with an id-keyed message.
  it('validates the concept-declared permalink with an id-keyed message', () => {
    expect(() => normalizeConcepts({ pages: { ...cfg, routing: 'page', permalink: '/:year/:slug' } })).toThrow(
      'cairn: concept "pages" is not dated, so permalink "/:year/:slug" cannot use the date token ":year"',
    );
  });

  it('carries summaryFields onto the descriptor and defaults it to empty', () => {
    const [withFields] = normalizeConcepts({
      posts: {
        dir: 'p',
        fields: {
          title: fields.text({ label: 'Title' }),
          description: fields.textarea({ label: 'Description' }),
          heroImage: fields.text({ label: 'Hero image' }),
        },
        summaryFields: ['description', 'heroImage'],
      },
    });
    expect(withFields.summaryFields).toEqual(['description', 'heroImage']);

    const [withoutFields] = normalizeConcepts({
      pages: { dir: 'g', fields: { title: fields.text({ label: 'Title' }) } },
    });
    expect(withoutFields.summaryFields).toEqual([]);
  });

  it('throws when a summaryFields key is not a declared field', () => {
    expect(() =>
      normalizeConcepts({
        posts: {
          dir: 'p',
          fields: { title: fields.text({ label: 'Title' }) },
          summaryFields: ['description'],
        },
      }),
    ).toThrow('cairn: concept "posts" summaryFields key "description" is not a declared field; declared fields: title');
  });

  it('accepts a summaryFields key that names a declared field, guarding the Set-of-keys derivation', () => {
    const [descriptor] = normalizeConcepts({
      posts: {
        dir: 'p',
        fields: {
          title: fields.text({ label: 'Title' }),
          description: fields.textarea({ label: 'Description' }),
        },
        summaryFields: ['description'],
      },
    });
    expect(descriptor.summaryFields).toEqual(['description']);
  });

  it('throws when a reference field names a concept not declared under content', () => {
    expect(() =>
      normalizeConcepts({
        posts: {
          dir: 'p',
          fields: {
            title: fields.text({ label: 'Title' }),
            author: fields.reference({ concept: 'nope', label: 'Author' }),
          },
        },
      }),
    ).toThrow('cairn: concept "posts" reference field "author" names concept "nope", which is not declared under content');
  });

  it('throws when an array(reference) field names a concept not declared under content', () => {
    expect(() =>
      normalizeConcepts({
        posts: {
          dir: 'p',
          fields: {
            title: fields.text({ label: 'Title' }),
            related: fields.array({ item: fields.reference({ concept: 'nope', label: 'Post' }), label: 'Related' }),
          },
        },
      }),
    ).toThrow('cairn: concept "posts" reference field "related" names concept "nope", which is not declared under content');
  });

  it('accepts a reference field whose concept is a declared key', () => {
    expect(() =>
      normalizeConcepts({
        posts: {
          dir: 'p',
          fields: {
            title: fields.text({ label: 'Title' }),
            author: fields.reference({ concept: 'pages', label: 'Author' }),
          },
        },
        pages: { dir: 'g', fields: { title: fields.text({ label: 'Title' }) } },
      }),
    ).not.toThrow();
  });
});

describe('a concept dir', () => {
  it.each(['/src/content/posts', 'src/content/posts/'])('refuses %s', (dir) => {
    const message = `cairn: concept "posts" dir "${dir}" must have no leading or trailing slash`;
    expect(() => defineConcept({ dir, label: 'posts', fields: {} })).toThrowError(message);
    expect(() => normalizeConcepts({ posts: { dir, fields: {} } })).toThrowError(message);
  });
});

describe('findConcept', () => {
  it('finds a normalized concept by id, undefined when absent', () => {
    const descriptors = normalizeConcepts(testAdapter.content);
    expect(findConcept(descriptors, 'pages')?.dir).toBe('src/content/pages');
    expect(findConcept(descriptors, 'events')).toBeUndefined();
  });
});

describe('a plain field record', () => {
  it('throws at defineConcept on a malformed pattern', () => {
    expect(() =>
      defineConcept({ dir: 'p', fields: { code: fields.text({ label: 'Code', pattern: '(' }) } }),
    ).toThrow(/pattern/i);
  });

  it('throws at defineConcept on two seo images', () => {
    expect(() =>
      defineConcept({
        dir: 'p',
        fields: {
          hero: fields.image({ label: 'Hero', seo: true }),
          card: fields.image({ label: 'Card', seo: true }),
        },
      }),
    ).toThrow(/at most one SEO image/);
  });

  it('enforces required for a concept that skipped defineConcept', () => {
    const [posts] = normalizeConcepts({
      posts: { dir: 'p', fields: { title: fields.text({ label: 'Title', required: true }) } },
    });
    expect(posts.validate({}, '')).toMatchObject({ ok: false, errors: { title: 'Title is required' } });
  });

  it("carries a concept's validate error to descriptor.validate", () => {
    const [posts] = normalizeConcepts({
      posts: {
        dir: 'p',
        fields: { title: fields.text({ label: 'Title' }) },
        validate: () => ({ title: 'Refused.' }),
      },
    });
    expect(posts.validate({ title: 'Hi' }, '')).toMatchObject({ ok: false, errors: { title: 'Refused.' } });
  });
});

describe('reserved concept ids', () => {
  const posts = testAdapter.content.posts!;

  it.each([...RESERVED_VIEW_IDS])('refuses the engine view id "%s" as a concept id', (id) => {
    expect(() => normalizeConcepts({ [id]: posts })).toThrow(new RegExp(`concept id "${id}" names an engine view`));
  });

  it('covers the fixed screens and the no-view segments', () => {
    for (const id of ['login', 'auth', 'editors', 'help', 'media', 'vocabulary', 'nav', 'settings']) {
      expect(RESERVED_VIEW_IDS.has(id)).toBe(true);
    }
  });

  it('shares one set with the dispatcher: a member added to it is refused by both', () => {
    const probeConcept = () => normalizeConcepts({ posts }).map((c) => ({ ...c, id: 'sharedprobe' }))[0];
    const mutable = RESERVED_VIEW_IDS as Set<string>;
    expect(parseAdminPath('/admin/sharedprobe/entry', [probeConcept()])).not.toBeNull();
    mutable.add('sharedprobe');
    try {
      expect(() => normalizeConcepts({ sharedprobe: posts })).toThrow(/engine view/);
      expect(parseAdminPath('/admin/sharedprobe', [probeConcept()])).toBeNull();
      expect(parseAdminPath('/admin/sharedprobe/entry', [probeConcept()])).toBeNull();
    } finally {
      mutable.delete('sharedprobe');
    }
  });
});

describe('a declaration refusal', () => {
  function refusal(declare: () => unknown): Partial<CairnError> {
    try {
      declare();
    } catch (error) {
      return error as CairnError;
    }
    return {};
  }

  it('names config.declaration-invalid on a concept, a field, and a block', () => {
    const concept = refusal(() => normalizeConcepts({ posts: { dir: '/p', fields: {} } }));
    expect(concept.conditionId).toBe('config.declaration-invalid');
    expect(concept.detail).toBe('cairn: concept "posts" dir "/p" must have no leading or trailing slash');

    const field = refusal(() => defineConcept({ dir: 'p', fields: { code: fields.text({ label: 'Code', pattern: '(' }) } }));
    expect(field.conditionId).toBe('config.declaration-invalid');
    expect(field.detail).toBe('cairn: field "Code" has an invalid pattern: (');
    expect(field.cause).toMatchObject({ name: 'SyntaxError' });

    const block = refusal(() => createRenderer({ components: [] } as never)); // idioms-allow: as-never  feeds the runtime guard a removed key
    expect(block.conditionId).toBe('config.declaration-invalid');
    expect(block.detail).toBe('cairn: createRenderer has no `components` key. Pass your block definitions as `blocks`, an array.');
  });
});
