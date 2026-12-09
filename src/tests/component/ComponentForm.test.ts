import { describe, it, expect, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import ComponentForm from '../../lib/admin/ComponentForm.svelte';
import { defineBlock, type BlockDef } from '../../lib/render/registry.js';
import { fields } from '../../lib/content/fields.js';

const base = { build: () => ({ type: 'element' as const, tagName: 'div', properties: {}, children: [] }), description: 'd', use: 'u' };
const callout = defineBlock({
  ...base, name: 'callout', label: 'Callout',
  attributes: {
    tone: fields.select({ label: 'Tone', required: true, options: ['note', 'warning'] }),
    pinned: fields.boolean({ label: 'Pinned' }),
  },
  slots: [
    { name: 'title', label: 'Title', kind: 'inline', required: true },
    { name: 'body', label: 'Body', kind: 'markdown' },
  ],
});

describe('ComponentForm fields', () => {
  it('renders a labeled field for each attribute and non-repeatable slot', async () => {
    const screen = await render(ComponentForm, { def: callout, onInsert: () => {} });
    await expect.element(screen.getByRole('combobox', { name: /tone/i })).toBeInTheDocument();
    await expect.element(screen.getByRole('checkbox', { name: /pinned/i })).toBeInTheDocument();
    await expect.element(screen.getByRole('textbox', { name: /title/i })).toBeInTheDocument();
    await expect.element(screen.getByRole('textbox', { name: /body/i })).toBeInTheDocument();
  });

  it('lists the select options from the schema', async () => {
    const screen = await render(ComponentForm, { def: callout, onInsert: () => {} });
    expect(screen.container.querySelectorAll('select option').length).toBeGreaterThanOrEqual(2);
  });

  it('names a flat field by its visible label without a redundant aria-label', async () => {
    const screen = await render(ComponentForm, { def: callout, onInsert: () => {} });
    // The textbox is found by its visible <label> text, proving the for/id pairing names it.
    const title = screen.getByRole('textbox', { name: 'Title' });
    await expect.element(title).toBeInTheDocument();
    // No redundant aria-label: the visible label is the sole accessible-name source.
    await expect.element(title).not.toHaveAttribute('aria-label');
  });
});

const grid: BlockDef = {
  ...base, name: 'grid', label: 'Grid',
  slots: [
    { name: 'title', label: 'Title', kind: 'inline' },
    { name: 'points', label: 'Points', kind: 'repeatable', itemFields: { text: fields.text({ label: 'Item' }) } },
  ],
} as BlockDef;

describe('ComponentForm repeatable slot', () => {
  it('adds and removes items in a repeatable slot', async () => {
    const screen = await render(ComponentForm, { def: grid, onInsert: () => {} });
    await screen.getByRole('button', { name: /add item/i }).click();
    await screen.getByRole('button', { name: /add item/i }).click();
    expect(screen.container.querySelectorAll('input[aria-label^="Points "]').length).toBe(2);
    await screen.getByRole('button', { name: /remove item 1/i }).click();
    expect(screen.container.querySelectorAll('input[aria-label^="Points "]').length).toBe(1);
  });

  it('gives each repeatable item input a 1-based indexed accessible name', async () => {
    const screen = await render(ComponentForm, { def: grid, onInsert: () => {} });
    const add = screen.getByRole('button', { name: /add item/i });
    await add.click();
    await add.click();
    await expect.element(screen.getByRole('textbox', { name: 'Points 1' })).toBeInTheDocument();
    await expect.element(screen.getByRole('textbox', { name: 'Points 2' })).toBeInTheDocument();
  });

  it('keeps repeatable item values in order after a mid-list removal', async () => {
    const screen = await render(ComponentForm, { def: grid, onInsert: () => {} });
    const add = screen.getByRole('button', { name: /add item/i });
    await add.click();
    await add.click();
    await add.click();
    const inputs = () => screen.container.querySelectorAll<HTMLInputElement>('input[aria-label^="Points "]');
    await screen.getByRole('textbox', { name: 'Points 1' }).fill('a');
    await screen.getByRole('textbox', { name: 'Points 2' }).fill('b');
    await screen.getByRole('textbox', { name: 'Points 3' }).fill('c');
    // Capture the third item's DOM node before removal. With a stable per-item key the "c" node
    // survives the splice unchanged; an index key reuses node positions, so the node that held
    // "c" is destroyed and the value identity does not follow the data.
    const cNodeBefore = inputs()[2];
    await screen.getByRole('button', { name: /remove item 2/i }).click();
    const remaining = inputs();
    expect(remaining.length).toBe(2);
    expect(remaining[0].value).toBe('a');
    expect(remaining[1].value).toBe('c');
    // The surviving "c" input is the same DOM node it was before, proving identity followed data.
    expect(remaining[1]).toBe(cNodeBefore);
  });
});

describe('ComponentForm submit', () => {
  it('inserts serialized markdown when valid', async () => {
    const onInsert = vi.fn();
    const screen = await render(ComponentForm, { def: callout, onInsert });
    await screen.getByRole('combobox', { name: /tone/i }).selectOptions('note');
    await screen.getByRole('textbox', { name: /title/i }).fill('Heads up');
    await screen.getByRole('button', { name: /^insert$/i }).click();
    expect(onInsert).toHaveBeenCalledWith(':::callout[Heads up]{tone="note"}\n:::');
  });

  it('shows an inline required error on a touched-empty field and keeps Insert disabled', async () => {
    const onInsert = vi.fn();
    const screen = await render(ComponentForm, { def: callout, onInsert });
    // Touch the required title by filling then clearing it, the way the incomplete state arises.
    const title = screen.getByRole('textbox', { name: /title/i });
    await title.fill('x');
    await title.fill('');
    await expect.element(title).toHaveAccessibleDescription('Title is required.');
    await expect.element(title).toHaveAttribute('aria-invalid', 'true');
    // Insert never fired and stays disabled while a required field is empty.
    await expect.element(screen.getByRole('button', { name: /^insert$/i })).toBeDisabled();
    expect(onInsert).not.toHaveBeenCalled();
  });

  it('renders the status region empty at load', async () => {
    const screen = await render(ComponentForm, { def: callout, onInsert: () => {} });
    const status = screen.container.querySelector('[role="status"]');
    expect(status).not.toBeNull();
    expect(status!.getAttribute('aria-live')).toBe('polite');
    expect(status!.textContent?.trim()).toBe('');
  });

  it('announces a required message as it appears', async () => {
    const screen = await render(ComponentForm, { def: callout, onInsert: () => {} });
    const title = screen.getByRole('textbox', { name: /title/i });
    await title.fill('x');
    await title.fill('');
    const status = screen.getByRole('status').element();
    await expect.poll(() => status.textContent).toContain('Title is required.');
    await title.fill('Heads up');
    await expect.poll(() => status.textContent).not.toContain('Title is required.');
  });

  it('announces two required fields that share a label', async () => {
    const def = defineBlock({
      ...base, name: 'twin', label: 'Twin',
      attributes: { heading: fields.text({ label: 'Title', required: true }) },
      slots: [{ name: 'title', label: 'Title', kind: 'inline', required: true }],
    });
    const screen = await render(ComponentForm, { def, onInsert: () => {} });
    for (const box of screen.getByRole('textbox', { name: 'Title' }).elements()) {
      (box as HTMLInputElement).focus();
      (box as HTMLInputElement).blur();
    }
    const status = screen.getByRole('status').element();
    await expect.poll(() => status.querySelectorAll('span').length).toBe(2);
  });
});

// A block whose validate hook the test steers: a field-keyed refusal, an error under a key no
// field declares, or a throw.
function hooked(validate: (attributes: Record<string, unknown>) => Record<string, string> | undefined): BlockDef {
  return defineBlock({
    ...base, name: 'banner', label: 'Banner',
    attributes: { tone: fields.text({ label: 'Tone' }) },
    validate,
  });
}

describe('ComponentForm validate hook', () => {
  it('shows a form message when validate throws', async () => {
    const onInsert = vi.fn();
    const def = hooked(() => {
      throw new Error('boom');
    });
    const screen = await render(ComponentForm, { def, onInsert });
    await screen.getByRole('button', { name: /^insert$/i }).click();
    await expect.element(screen.getByRole('alert')).toHaveTextContent("Couldn't check this block's fields. Ask your site's developer for help.");
    await expect.element(screen.getByRole('alert')).toHaveFocus();
    expect(onInsert).not.toHaveBeenCalled();
  });

  it('shows a form message for an error keyed to no field', async () => {
    const onInsert = vi.fn();
    const def = hooked(() => ({ layout: 'Pick a wider layout.' }));
    const screen = await render(ComponentForm, { def, onInsert });
    await screen.getByRole('button', { name: /^insert$/i }).click();
    await expect.element(screen.getByRole('alert')).toHaveTextContent('Pick a wider layout.');
    expect(onInsert).not.toHaveBeenCalled();
  });

  it('clears earlier field messages when validate throws', async () => {
    let calls = 0;
    const def = hooked(() => {
      calls += 1;
      if (calls === 1) return { tone: 'Tone must be loud.' };
      throw new Error('boom');
    });
    const screen = await render(ComponentForm, { def, onInsert: () => {} });
    const insert = screen.getByRole('button', { name: /^insert$/i });
    await insert.click();
    await expect.element(screen.getByText('Tone must be loud.')).toBeInTheDocument();
    await insert.click();
    await expect.element(screen.getByText(/couldn't check this block's fields/i)).toBeInTheDocument();
    await expect.element(screen.getByText('Tone must be loud.')).not.toBeInTheDocument();
    await expect.element(screen.getByRole('textbox', { name: 'Tone' })).toHaveAttribute('aria-invalid', 'false');
  });
});

describe('ComponentForm refused fields', () => {
  const refusing = defineBlock({
    ...base, name: 'refusing', label: 'Refusing',
    attributes: { tone: fields.text({ label: 'Tone', help: 'Sets the colour.' }) },
    slots: [
      { name: 'title', label: 'Title', kind: 'inline' },
      { name: 'points', label: 'Points', kind: 'repeatable', itemFields: { text: fields.text({ label: 'Item' }) } },
    ],
    validate: () => ({ tone: 'Tone must be loud.', title: 'Title is too long.', points: 'Add a point.' }),
  });

  it('announces one message when several fields are refused', async () => {
    const onInsert = vi.fn();
    const screen = await render(ComponentForm, { def: refusing, onInsert });
    await screen.getByRole('button', { name: /^insert$/i }).click();
    await expect.element(screen.getByText('Tone must be loud.')).toBeInTheDocument();
    // The status region stays mounted but empty, so the alert is the one message read out.
    const live = [...screen.container.querySelectorAll('[role="alert"], [aria-live]')].filter((el) => el.textContent?.trim());
    expect(live.length).toBe(1);
    expect(live[0].textContent?.trim()).toBe('Check the fields that show an error: Tone, Title, Points.');
    await expect.element(screen.getByRole('alert')).toHaveFocus();
    expect(onInsert).not.toHaveBeenCalled();
  });

  it('ties each refused field to its message', async () => {
    const screen = await render(ComponentForm, { def: refusing, onInsert: () => {} });
    await screen.getByRole('button', { name: /^insert$/i }).click();
    await expect.element(screen.getByText('Tone must be loud.')).toBeInTheDocument();
    const described = (el: Element) =>
      el.getAttribute('aria-describedby')!.split(' ').map((id) => document.getElementById(id)?.textContent?.trim());
    expect(described(screen.getByRole('textbox', { name: 'Tone' }).element())).toEqual(['Tone must be loud.', 'Sets the colour.']);
    expect(described(screen.getByRole('textbox', { name: 'Title' }).element())).toEqual(['Title is too long.']);
    expect(described(screen.container.querySelector('fieldset')!)).toEqual(['Add a point.']);
  });

  it('names the refused fields in the form alert', async () => {
    const def = defineBlock({
      ...refusing, name: 'partial',
      validate: () => ({ points: 'Add a point.', tone: 'Tone must be loud.' }),
    });
    const screen = await render(ComponentForm, { def, onInsert: () => {} });
    await screen.getByRole('button', { name: /^insert$/i }).click();
    await expect.element(screen.getByRole('alert')).toHaveTextContent('Check the fields that show an error: Tone, Points.');
  });

  it('marks the empty items of a refused repeatable slot invalid', async () => {
    const screen = await render(ComponentForm, { def: refusing, onInsert: () => {} });
    await screen.getByRole('button', { name: 'Add item' }).click();
    await screen.getByRole('button', { name: 'Add item' }).click();
    await screen.getByRole('textbox', { name: 'Points 1' }).fill('First');
    await screen.getByRole('button', { name: /^insert$/i }).click();
    await expect.element(screen.getByRole('alert')).toBeInTheDocument();
    const empty = screen.getByRole('textbox', { name: 'Points 2' }).element();
    expect(empty.getAttribute('aria-invalid')).toBe('true');
    expect(document.getElementById(empty.getAttribute('aria-describedby')!)?.textContent?.trim()).toBe('Add a point.');
    const filled = screen.getByRole('textbox', { name: 'Points 1' }).element();
    expect(filled.hasAttribute('aria-invalid')).toBe(false);
    expect(filled.hasAttribute('aria-describedby')).toBe(false);
  });

  it('marks a refused icon field invalid', async () => {
    const def = defineBlock({
      ...base, name: 'iconrefused', label: 'Icon refused',
      attributes: { glyph: fields.icon({ label: 'Glyph' }) },
      validate: () => ({ glyph: 'Pick another glyph.' }),
    });
    const screen = await render(ComponentForm, { def, icons: { leaf: 'M1 1h2' }, onInsert: () => {} });
    const group = screen.getByRole('radiogroup', { name: 'Glyph' });
    await expect.element(group).not.toHaveAttribute('aria-invalid');
    await screen.getByRole('button', { name: /^insert$/i }).click();
    await expect.element(group).toHaveAttribute('aria-invalid', 'true');
  });
});

describe('ComponentForm required-field marking and Insert gating', () => {
  it('marks a required field with an asterisk and aria-required', async () => {
    const screen = await render(ComponentForm, { def: callout, onInsert: () => {} });
    const tone = screen.getByRole('combobox', { name: /tone/i });
    await expect.element(tone).toHaveAttribute('aria-required', 'true');
    // The visible asterisk sits beside the required field's label.
    expect(screen.container.querySelectorAll('[data-testid="cairn-pk-req"]').length).toBeGreaterThanOrEqual(1);
  });

  it('disables Insert while a required field is empty and enables it once filled', async () => {
    const screen = await render(ComponentForm, { def: callout, onInsert: () => {} });
    const insert = screen.getByRole('button', { name: /^insert$/i });
    await expect.element(insert).toBeDisabled();
    await screen.getByRole('combobox', { name: /tone/i }).selectOptions('note');
    await screen.getByRole('textbox', { name: /title/i }).fill('Heads up');
    await expect.element(insert).not.toBeDisabled();
  });

  it('marks required slot inputs with aria-required', async () => {
    const screen = await render(ComponentForm, { def: requiredSlots, onInsert: () => {} });
    // The required inline (text) slot and the required markdown (textarea) slot both expose
    // requiredness programmatically, not only through the visible asterisk.
    await expect.element(screen.getByRole('textbox', { name: /headline/i })).toHaveAttribute('aria-required', 'true');
    await expect.element(screen.getByRole('textbox', { name: /summary/i })).toHaveAttribute('aria-required', 'true');
  });
});

const requiredSlots: BlockDef = {
  ...base, name: 'feature', label: 'Feature',
  slots: [
    { name: 'headline', label: 'Headline', kind: 'inline', required: true },
    { name: 'summary', label: 'Summary', kind: 'markdown', required: true },
  ],
} as BlockDef;

const repeatable: BlockDef = {
  ...base, name: 'list', label: 'List',
  slots: [
    {
      name: 'points', label: 'Point', kind: 'repeatable',
      itemFields: { text: fields.text({ label: 'Item' }) },
      itemLabel: (item) => (typeof item.text === 'string' ? item.text.slice(0, 12) : ''),
    },
  ],
} as BlockDef;

describe('ComponentForm itemLabel', () => {
  it('labels a repeatable row from itemLabel and falls back to the index when it is empty', async () => {
    const screen = await render(ComponentForm, { def: repeatable, onInsert: () => {} });
    const add = screen.getByRole('button', { name: /add/i });
    await add.click();
    // Empty item: itemLabel returns '', so the row falls back to the indexed label.
    await expect.element(screen.getByRole('textbox', { name: 'Point 1' })).toBeInTheDocument();
    // Once filled, the row tag reflects itemLabel's derived value.
    await screen.getByRole('textbox', { name: 'Point 1' }).fill('Adult $18');
    await expect.element(screen.getByText('Adult $18')).toBeInTheDocument();
  });
});

const previewCallout = defineBlock({
  ...base, name: 'callout', label: 'Callout',
  preview: { attributes: { tone: 'note' }, slots: { title: 'Sample title', body: 'Sample body' } },
  attributes: { tone: fields.select({ label: 'Tone', required: true, options: ['note', 'warning'] }) },
  slots: [
    { name: 'title', label: 'Title', kind: 'inline', required: true },
    { name: 'body', label: 'Body', kind: 'markdown' },
  ],
});

describe('ComponentForm preview seeding', () => {
  it('seeds the form from previewValues when the def declares a preview', async () => {
    const screen = await render(ComponentForm, { def: previewCallout, onInsert: () => {} });
    await expect.element(screen.getByRole('textbox', { name: /title/i })).toHaveValue('Sample title');
    await expect.element(screen.getByRole('combobox', { name: /tone/i })).toHaveValue('note');
  });

  it('focuses the first field on mount', async () => {
    const screen = await render(ComponentForm, { def: callout, onInsert: () => {} });
    const tone = screen.getByRole('combobox', { name: /tone/i });
    await expect.element(tone).toBeInTheDocument();
    expect(document.activeElement).toBe(tone.element());
  });
});

describe('ComponentForm initial values', () => {
  it('seeds the form from initial when provided, overriding previewValues', async () => {
    const initial = {
      attributes: { tone: 'warning', pinned: true },
      slots: { title: 'Edited title', body: 'Edited body' },
    };
    const screen = await render(ComponentForm, {
      def: previewCallout, onInsert: () => {}, initial,
    });
    await expect.element(screen.getByRole('textbox', { name: /title/i })).toHaveValue('Edited title');
    await expect.element(screen.getByRole('combobox', { name: /tone/i })).toHaveValue('warning');
  });
});

describe('ComponentForm submit label', () => {
  it('renders the submit button with the default Insert label', async () => {
    const screen = await render(ComponentForm, { def: callout, onInsert: () => {} });
    await expect.element(screen.getByRole('button', { name: /^insert$/i })).toBeInTheDocument();
  });

  it('renders the submit button with a custom submitLabel', async () => {
    const screen = await render(ComponentForm, { def: callout, onInsert: () => {}, submitLabel: 'Update' });
    await expect.element(screen.getByRole('button', { name: /^update$/i })).toBeInTheDocument();
    await expect.element(screen.getByRole('button', { name: /^insert$/i })).not.toBeInTheDocument();
  });
});

// Characterization of every FieldDescriptor arm this dispatcher branches on. select and boolean
// are covered above; this fills in the rest, one arm each. multiselect/image/object/reference/array
// never reach a real component attribute (checkComponentAttributes rejects them at defineBlock),
// so those five bypass defineBlock to exercise the same generic fallback the type checker still
// has to cover.
describe('ComponentForm attribute help', () => {
  const helped = defineBlock({
    ...base, name: 'attrhelp', label: 'Attr help',
    attributes: {
      tone: fields.select({ label: 'Tone', required: true, options: ['note', 'warning'], help: 'Sets the colour.' }),
      pinned: fields.boolean({ label: 'Pinned', help: 'Keeps it at the top.' }),
      site: fields.url({ label: 'Site', help: 'Full address.' }),
      plain: fields.text({ label: 'Plain' }),
    },
  });

  it('renders each attribute help after its control and describes the control by it', async () => {
    const screen = await render(ComponentForm, { def: helped, onInsert: () => {} });
    const describedBy = (el: HTMLElement) => document.getElementById(el.getAttribute('aria-describedby')!)?.textContent?.trim();
    expect(describedBy(screen.getByRole('combobox', { name: /tone/i }).element() as HTMLElement)).toBe('Sets the colour.');
    expect(describedBy(screen.getByRole('checkbox', { name: /pinned/i }).element() as HTMLElement)).toBe('Keeps it at the top.');
    expect(describedBy(screen.getByLabelText('Site').element() as HTMLElement)).toBe('Full address.');
  });

  it('lists the error and the hint together on an attribute', async () => {
    const screen = await render(ComponentForm, { def: helped, onInsert: () => {} });
    const el = screen.getByRole('combobox', { name: /tone/i }).element() as HTMLElement;
    el.focus();
    el.blur();
    await expect.poll(() => el.getAttribute('aria-describedby')).toMatch(/^\S+-err-tone \S+-hint-tone$/);
  });

  it('describes an icon attribute by its help, on the radiogroup', async () => {
    const iconDef = defineBlock({
      ...base, name: 'iconhelp', label: 'Icon help',
      attributes: { glyph: fields.icon({ label: 'Glyph', help: 'Pick a glyph.' }) },
    });
    const screen = await render(ComponentForm, { def: iconDef, icons: { leaf: 'M1 1h2' }, onInsert: () => {} });
    const group = screen.getByRole('radiogroup').element() as HTMLElement;
    expect(document.getElementById(group.getAttribute('aria-describedby')!)?.textContent?.trim()).toBe('Pick a glyph.');
  });

  it('scopes hint ids per mounted form so two forms never share an id', async () => {
    await render(ComponentForm, { def: helped, onInsert: () => {} });
    await render(ComponentForm, { def: helped, onInsert: () => {} });
    const ids = [...document.querySelectorAll('[id$="hint-tone"]')].map((n) => n.id);
    expect(ids.length).toBe(2);
    expect(new Set(ids).size).toBe(2);
    for (const el of document.querySelectorAll('select[aria-describedby]')) {
      expect(document.getElementById(el.getAttribute('aria-describedby')!.split(' ').pop()!)).not.toBeNull();
    }
  });

  it('adds no hint element for an attribute without help', async () => {
    const screen = await render(ComponentForm, { def: helped, onInsert: () => {} });
    const plain = screen.getByLabelText('Plain').element() as HTMLElement;
    expect(plain.hasAttribute('aria-describedby')).toBe(false);
    expect(document.querySelector('[id$="hint-plain"]')).toBeNull();
  });
});

describe('ComponentForm attribute-arm dispatch (characterization: every FieldDescriptor arm)', () => {
  it('renders the generic fallback input for text, number, url, and date, each with its matching HTML input type', async () => {
    const def = defineBlock({
      ...base, name: 'kinds', label: 'Kinds',
      attributes: {
        title: fields.text({ label: 'Title' }),
        count: fields.number({ label: 'Count' }),
        site: fields.url({ label: 'Site' }),
        day: fields.date({ label: 'Day' }),
      },
    });
    const screen = await render(ComponentForm, { def, onInsert: () => {} });
    const typeOf = (label: string) => (screen.getByLabelText(label).element() as HTMLInputElement).type;
    expect(typeOf('Title')).toBe('text');
    expect(typeOf('Count')).toBe('number');
    expect(typeOf('Site')).toBe('url');
    expect(typeOf('Day')).toBe('date');
  });

  it('renders the icon picker radiogroup when an icon set is supplied, and the generic fallback text input otherwise', async () => {
    const def = defineBlock({
      ...base, name: 'glyph', label: 'Glyph',
      attributes: { glyph: fields.icon({ label: 'Glyph' }) },
    });
    const withIcons = await render(ComponentForm, { def, icons: { leaf: 'M1 1h2' }, onInsert: () => {} });
    await expect.element(withIcons.getByRole('radiogroup', { name: 'Glyph' })).toBeInTheDocument();
    await withIcons.unmount();

    const withoutIcons = await render(ComponentForm, { def, onInsert: () => {} });
    expect((withoutIcons.getByLabelText('Glyph').element() as HTMLInputElement).type).toBe('text');
    expect(withoutIcons.container.querySelector('[role="radiogroup"]')).toBeNull();
  });

  it('renders the generic fallback text input for a multiselect, image, object, reference, or array attribute, since a component attribute is never one of those in practice', async () => {
    const def: BlockDef = {
      ...base, name: 'unusual', label: 'Unusual',
      attributes: {
        tags: fields.multiselect({ label: 'Tags' }),
        photo: fields.image({ label: 'Photo' }),
        meta: fields.object({ label: 'Meta', fields: {} }),
        author: fields.reference({ label: 'Author', concept: 'pages' }),
        related: fields.array({ item: fields.text({ label: 'Item' }), label: 'Related' }),
      },
    };
    const screen = await render(ComponentForm, { def, onInsert: () => {} });
    for (const label of ['Tags', 'Photo', 'Meta', 'Author', 'Related']) {
      expect((screen.getByLabelText(label).element() as HTMLInputElement).type).toBe('text');
    }
  });
});

describe('ComponentForm slot help', () => {
  const helped = defineBlock({
    ...base, name: 'helped', label: 'Helped',
    slots: [
      { name: 'title', label: 'Title', kind: 'inline', required: true, help: 'Keep it short.' },
      { name: 'body', label: 'Body', kind: 'markdown', help: 'Plain markdown.' },
      { name: 'plain', label: 'Plain', kind: 'inline' },
      { name: 'points', label: 'Points', kind: 'repeatable', help: 'One per line.', itemFields: { text: fields.text({ label: 'Item' }) } },
    ],
  });

  it('shows help under a flat slot and describes the control by it', async () => {
    const screen = await render(ComponentForm, { def: helped, onInsert: () => {} });
    const el = screen.getByRole('textbox', { name: 'Body' }).element() as HTMLElement;
    const hint = document.getElementById(el.getAttribute('aria-describedby')!);
    expect(hint?.textContent?.trim()).toBe('Plain markdown.');
  });

  it('describes a repeatable slot by its help', async () => {
    const screen = await render(ComponentForm, { def: helped, onInsert: () => {} });
    const fs = screen.container.querySelector('fieldset')!;
    expect(document.getElementById(fs.getAttribute('aria-describedby')!)?.textContent?.trim()).toBe('One per line.');
  });

  it('lists the error and the hint together when both show', async () => {
    const screen = await render(ComponentForm, { def: helped, onInsert: () => {} });
    const el = screen.getByRole('textbox', { name: 'Title' }).element() as HTMLInputElement;
    el.focus();
    el.blur();
    await expect.poll(() => el.getAttribute('aria-describedby')).toMatch(/^\S+-err-title \S+-hint-title$/);
  });

  it('adds no description and no hint element for a slot without help', async () => {
    const screen = await render(ComponentForm, { def: helped, onInsert: () => {} });
    const plain = screen.getByRole('textbox', { name: 'Plain' }).element() as HTMLElement;
    expect(plain.hasAttribute('aria-describedby')).toBe(false);
    expect(document.querySelector('[id$="hint-plain"]')).toBeNull();
  });
});
