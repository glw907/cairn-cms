import { describe, it, expect } from 'vitest';
import { fields } from '../../lib/content/fields.js';
import type { FieldDescriptor } from '../../lib/content/fields.js';
import { defineFieldset } from '../../lib/content/fieldset.js';

const fs = defineFieldset({
  title:  fields.text({ label: 'Title', required: true, max: 5 }),
  count:  fields.number({ label: 'Count', min: 1, max: 3 }),
  status: fields.select({ label: 'Status', options: ['draft', 'published'] }),
  site:   fields.url({ label: 'Site' }),
});

describe('fieldset.validate', () => {
  it('normalizes valid input and drops empty optionals', () => {
    const r = fs.validate({ title: 'Hi', count: '2', status: 'draft', site: '' }, '');
    expect(r).toEqual({ ok: true, data: { title: 'Hi', count: 2, status: 'draft' } });
  });
  it('flags a missing required field by key', () => {
    const r = fs.validate({ title: '' }, '');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors).toEqual({ title: 'Title is required' });
  });
  it('enforces number bounds, select membership, and url format', () => {
    expect(fs.validate({ title: 'Hi', count: '9' }, '').ok).toBe(false);
    expect(fs.validate({ title: 'Hi', status: 'nope' }, '').ok).toBe(false);
    expect(fs.validate({ title: 'Hi', site: 'not a url' }, '').ok).toBe(false);
  });
});

describe('fieldset.validate edge cases', () => {
  const edge = defineFieldset({
    n: fields.number({ label: 'N' }), // unbounded, so no max masks a non-finite value
  });

  it('rejects a non-finite number', () => {
    expect(edge.validate({ n: 'Infinity' }, '').ok).toBe(false);
    expect(edge.validate({ n: '-Infinity' }, '').ok).toBe(false);
    expect(edge.validate({ n: '1e400' }, '').ok).toBe(false); // overflows to Infinity
    expect(edge.validate({ n: '42' }, '')).toEqual({ ok: true, data: { n: 42 } });
  });
});

describe('fieldset text constraints (v1 parity)', () => {
  const fs = defineFieldset({
    title: fields.text({ label: 'Title', max: 5 }),
    code:  fields.text({ label: 'Code', pattern: '^[A-Z]{3}$' }),
  });
  it('enforces max length (the old fixture masked this)', () => {
    expect(fs.validate({ title: 'toolong' }, '').ok).toBe(false);
    expect(fs.validate({ title: 'ok' }, '')).toEqual({ ok: true, data: { title: 'ok' } });
  });
  it('enforces a pattern', () => {
    expect(fs.validate({ code: 'abc' }, '').ok).toBe(false);
    expect(fs.validate({ code: 'ABC' }, '')).toEqual({ ok: true, data: { code: 'ABC' } });
  });
  it('throws on a bad pattern at defineFieldset() construction', () => {
    expect(() => defineFieldset({ x: fields.text({ label: 'X', pattern: '(' }) })).toThrow(/X/);
  });
});

describe('fieldset date bounds (v1 parity)', () => {
  const fs = defineFieldset({ d: fields.date({ label: 'D', min: '2020-01-01', max: '2020-12-31' }) });
  it('rejects a date outside the bounds', () => {
    expect(fs.validate({ d: '2019-06-01' }, '').ok).toBe(false);
    expect(fs.validate({ d: '2021-06-01' }, '').ok).toBe(false);
    expect(fs.validate({ d: '2020-06-01' }, '')).toEqual({ ok: true, data: { d: '2020-06-01' } });
  });
});

describe('fieldset parsed-YAML input symmetry', () => {
  const fs = defineFieldset({ n: fields.number({ label: 'N', min: 0 }) });
  it('accepts a parsed numeric value, not only a form string', () => {
    expect(fs.validate({ n: 5 }, '')).toEqual({ ok: true, data: { n: 5 } });  // a number, not '5'
    expect(fs.validate({ n: 0 }, '')).toEqual({ ok: true, data: { n: 0 } });  // 0 is a real value, not empty
  });
});

describe('fieldset multiselect lone scalar', () => {
  const fs = defineFieldset({ tags: fields.multiselect({ label: 'Tags' }) });
  const req = defineFieldset({ tags: fields.multiselect({ label: 'Tags', required: true }) });
  it('coerces a lone scalar to a single-element list', () => {
    expect(fs.validate({ tags: 'news' }, '')).toEqual({ ok: true, data: { tags: ['news'] } });
  });
  it('a present scalar satisfies required (no misleading "is required")', () => {
    expect(req.validate({ tags: 'news' }, '')).toEqual({ ok: true, data: { tags: ['news'] } });
    expect(req.validate({ tags: '' }, '').ok).toBe(false);
  });
});

describe('fieldset multiselect creatable', () => {
  const closed = defineFieldset({ topics: fields.multiselect({ label: 'T', options: ['a'] }) });
  const open = defineFieldset({ topics: fields.multiselect({ label: 'T', options: ['a'], creatable: true }) });
  it('keeps a value outside options when creatable', () => {
    expect(open.validate({ topics: ['new'] }, '')).toEqual({ ok: true, data: { topics: ['new'] } });
  });
  it('still refuses an unknown value when not creatable', () => {
    expect(closed.validate({ topics: ['new'] }, '').ok).toBe(false);
  });
});

// The image-object normalization matrix, ported from the v1 validate suite (the v2 coerceImage is
// the same logic): a well-formed object normalizes, a missing alt defaults to empty, a blank caption
// drops, the decorative flag carries only when an explicit true, and a malformed value drops the key.
describe('fieldset image field (v1 parity)', () => {
  const fs = defineFieldset({ image: fields.image({ label: 'Hero' }) });

  it('normalizes a valid object and carries a non-empty caption', () => {
    expect(fs.validate({ image: { src: 'media:a.0123456789abcdef', alt: 'x', caption: 'A line.' } }, '')).toEqual({
      ok: true,
      data: { image: { src: 'media:a.0123456789abcdef', alt: 'x', caption: 'A line.' } },
    });
  });

  it('defaults a missing alt to an empty string and never fails on empty alt', () => {
    expect(fs.validate({ image: { src: 'media:a.0123456789abcdef' } }, '')).toEqual({
      ok: true,
      data: { image: { src: 'media:a.0123456789abcdef', alt: '' } },
    });
  });

  it('omits an empty or whitespace caption', () => {
    expect(fs.validate({ image: { src: 'media:a.0123456789abcdef', alt: 'x', caption: '   ' } }, '')).toEqual({
      ok: true,
      data: { image: { src: 'media:a.0123456789abcdef', alt: 'x' } },
    });
  });

  it('keeps the decorative key only for an explicit true', () => {
    expect(fs.validate({ image: { src: 'media:a.0123456789abcdef', alt: '', decorative: true } }, '')).toEqual({
      ok: true,
      data: { image: { src: 'media:a.0123456789abcdef', alt: '', decorative: true } },
    });
    expect(fs.validate({ image: { src: 'media:a.0123456789abcdef', alt: 'x', decorative: false } }, '')).toEqual({
      ok: true,
      data: { image: { src: 'media:a.0123456789abcdef', alt: 'x' } },
    });
    expect(fs.validate({ image: { src: 'media:a.0123456789abcdef', alt: 'x', decorative: 'true' } }, '')).toEqual({
      ok: true,
      data: { image: { src: 'media:a.0123456789abcdef', alt: 'x' } },
    });
  });

  it('drops the key for an empty, absent, or malformed value without throwing', () => {
    expect((fs.validate({ image: { src: '', alt: 'x' } }, '') as { data: object }).data).toEqual({});
    expect((fs.validate({}, '') as { data: object }).data).toEqual({});
    expect(fs.validate({ image: 'a string' }, '')).toEqual({ ok: true, data: {} });
    expect(fs.validate({ image: { alt: 'no src' } }, '')).toEqual({ ok: true, data: {} });
    expect(fs.validate({ image: { src: 42 } }, '')).toEqual({ ok: true, data: {} });
  });

  it('enforces required on a missing src, never on a missing alt', () => {
    const req = defineFieldset({ image: fields.image({ label: 'Hero', required: true }) });
    expect(req.validate({}, '').ok).toBe(false);
    expect(req.validate({ image: { src: '', alt: 'x' } }, '').ok).toBe(false);
    expect(req.validate({ image: 'a string' }, '').ok).toBe(false);
    expect(req.validate({ image: { src: 'media:a.0123456789abcdef', alt: '' } }, '')).toEqual({
      ok: true,
      data: { image: { src: 'media:a.0123456789abcdef', alt: '' } },
    });
  });
});

describe('fieldset reference and array(reference)', () => {
  const fs = defineFieldset({
    author: fields.reference({ concept: 'pages', label: 'Author', required: true }),
    related: fields.array({ item: fields.reference({ concept: 'posts', label: 'Post' }), label: 'Related' }) });

  it('validates reference and array(reference) ids', () => {
    expect(fs.validate({ author: 'jane-doe', related: ['a-post', 'b-post'] }, '')).toEqual({
      ok: true,
      data: { author: 'jane-doe', related: ['a-post', 'b-post'] },
    });
    const missing = fs.validate({ author: '', related: [] }, '');
    expect(missing.ok).toBe(false);
    if (!missing.ok) expect(missing.errors).toEqual({ author: 'Author is required' });
    const invalid = fs.validate({ author: 'Not An Id' }, '');
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) expect(invalid.errors).toEqual({ author: 'Author is not a valid reference' });
  });

  it('coerces a lone scalar in an array slot to a single-element list', () => {
    expect(fs.validate({ author: 'jane-doe', related: 'b-post' }, '')).toEqual({
      ok: true,
      data: { author: 'jane-doe', related: ['b-post'] },
    });
  });

  it('keeps a date-shaped id element as the string it was written', () => {
    expect(fs.validate({ author: 'jane-doe', related: ['2026-01-02'] }, '')).toEqual({
      ok: true,
      data: { author: 'jane-doe', related: ['2026-01-02'] },
    });
  });
});

describe('fieldset.validate nested containers', () => {
  it('reports a nested required error with a multi-segment path', () => {
    const fs = defineFieldset({
      faq: fields.array({ item: fields.object({ fields: { q: fields.text({ label: 'Question', required: true }), a: fields.textarea({ label: 'Answer' }) } }), label: 'FAQ' }) });
    const r = fs.validate({ faq: [{ q: '', a: 'an answer' }] }, '');
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.issues).toEqual([{ path: ['faq', 0, 'q'], message: 'Question is required' }]);
      expect(r.errors.faq).toBe('Question is required'); // back-compat: top-level key carries the first message
    }
  });

  it('validates and stores a clean array of objects', () => {
    const fs = defineFieldset({ faq: fields.array({ item: fields.object({ fields: { q: fields.text({ label: 'Q', required: true }), a: fields.textarea({ label: 'A' }) } }), label: 'Items' }) });
    const r = fs.validate({ faq: [{ q: 'one', a: 'two' }, { q: 'three' }] }, '');
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.data.faq).toEqual([{ q: 'one', a: 'two' }, { q: 'three' }]);
  });

  it('reports an object leaf error with a two-segment path', () => {
    const fs = defineFieldset({ meta: fields.object({ fields: { count: fields.number({ label: 'Count', integer: true }) } }) });
    const r = fs.validate({ meta: { count: '1.5' } }, '');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.issues).toEqual([{ path: ['meta', 'count'], message: 'Count must be a whole number' }]);
  });

  it('reports an array-of-leaf element error with an index path', () => {
    const fs = defineFieldset({ links: fields.array({ item: fields.url({ label: 'Link' }), label: 'Items' }) });
    const r = fs.validate({ links: ['https://ok.example', 'not-a-url'] }, '');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.issues).toEqual([{ path: ['links', 1], message: 'Link is not a valid URL' }]);
  });
});

// The validate cross-field path, ported from the v1 defineFields suite.
describe('fieldset validate cross-field rule', () => {
  const fs = defineFieldset(
    {
      title: fields.text({ label: 'Title', required: true }),
      date: fields.date({ label: 'Date', required: true }),
      updated: fields.date({ label: 'Updated' }),
    },
    {
      validate: (data) => {
        const date = data.date as string | undefined;
        const updated = data.updated as string | undefined;
        if (updated && date && updated < date) return { updated: 'Updated cannot precede the date' };
        return undefined;
      },
    },
  );

  it('returns a validate error when the cross-field rule fails', () => {
    const r = fs.validate({ title: 'x', date: '2026-02-01', updated: '2026-01-01' }, '');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.updated).toMatch(/cannot precede/);
  });

  it('passes when validate returns nothing', () => {
    expect(fs.validate({ title: 'x', date: '2026-02-01', updated: '2026-02-02' }, '').ok).toBe(true);
  });
});

describe('fieldset validate hook', () => {
  it('skips validate when a per-field check fails', () => {
    const seen: Array<Record<string, unknown>> = [];
    const fs = defineFieldset(
      { title: fields.text({ label: 'Title', required: true, max: 10 }) },
      {
        validate: (data) => {
          seen.push(data);
          return undefined;
        },
      },
    );
    const refused = fs.validate({ title: 'far too long for the field' }, '');
    expect(refused.ok).toBe(false);
    expect(seen).toEqual([]);
    expect(fs.validate({ title: 'Short' }, 'Body.').ok).toBe(true);
    expect(seen).toEqual([{ title: 'Short' }]);
  });
});

// validateField's switch over field.type is exhaustive over FieldDescriptor at compile time; the
// default arm is reachable only via an unsafe cast (a descriptor type the union does not name). It
// must degrade to the same bare-string, no-further-validation value the icon arm returns,
// never throw, since this runs on the save-validation request path.
describe('validateField default arm (an out-of-union descriptor, cast through unknown)', () => {
  it('degrades to a trimmed bare-string value rather than throwing', () => {
    const mystery = { type: 'mystery', label: 'Mystery' } as unknown as FieldDescriptor;
    const mysteryFieldset = defineFieldset({ mystery });
    expect(mysteryFieldset.validate({ mystery: '  value  ' }, '')).toEqual({
      ok: true,
      data: { mystery: 'value' },
    });
  });

  it('drops an empty value as not provided', () => {
    const mystery = { type: 'mystery', label: 'Mystery' } as unknown as FieldDescriptor;
    const mysteryFieldset = defineFieldset({ mystery });
    expect(mysteryFieldset.validate({}, '')).toEqual({ ok: true, data: {} });
  });
});

describe('fieldset date time of day and boolean strictness', () => {
  const fs = defineFieldset({ d: fields.date({ label: 'D' }), b: fields.boolean({ label: 'B' }) });
  it('refuses a time of day, naming the day as written', () => {
    for (const d of ['2024-03-15 20:00:00 -08:00', '2024-03-15T20:00:00Z']) {
      const r = fs.validate({ d }, '');
      expect(r.ok ? [] : (r.issues ?? []).map((i) => i.message)).toEqual(['D has a time of day. Write the date alone: 2024-03-15']);
    }
    expect(fs.validate({ d: '2024-13-45' }, '').ok).toBe(false);
  });
  it('stores true, omits the empty readings, and refuses anything else', () => {
    expect(fs.validate({ b: true }, '')).toEqual({ ok: true, data: { b: true } });
    for (const b of [false, undefined, null, '']) expect(fs.validate({ b }, '')).toEqual({ ok: true, data: {} });
    for (const b of ['true', 'yes', 1, 0]) {
      const r = fs.validate({ b }, '');
      expect(r.ok ? [] : (r.issues ?? []).map((i) => i.message)).toEqual(['B must be true or false']);
    }
  });
});
