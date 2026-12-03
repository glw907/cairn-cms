// cairn-cms: the component directive grammar (`:::name[label]{key="value"}`), the codec between a
// component's serialized markdown and its parsed slot/attribute values. `serializeComponent` and
// `parseComponent`/`parseComponentWithRawKeys` are inverses of each other over that one grammar, so
// the editor's insert form and the validator round-trip through the same string shape.
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkDirective from 'remark-directive';
import remarkStringify from 'remark-stringify';
import type { Root, RootContent } from 'mdast';
import { previewValues } from './registry.js';
import { isDirectiveLabel } from './remark-directives.js';
import type { BlockDef, ComponentValues, SlotDef } from './registry.js';

const COLON = ':';

function attrBlock(def: BlockDef, values: ComponentValues): string {
  const parts: string[] = [];
  for (const [name, field] of Object.entries(def.attributes ?? {})) {
    const v = values.attributes[name];
    if (field.type === 'boolean') {
      if (v === true) parts.push(`${name}="true"`);
    } else if (typeof v === 'string' && v !== '') {
      // The directive attribute grammar (mdast-util-directive) treats a literal `"` as the value
      // terminator and decodes HTML entities, so a backslash escape does not survive a round-trip.
      // Encode `&` first (so existing entities are not double-decoded) then `"`; the parser decodes
      // both back. A backslash is literal in this grammar and needs no escaping.
      const escaped = v.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
      parts.push(`${name}="${escaped}"`);
    }
  }
  return parts.length ? `{${parts.join(' ')}}` : '';
}

function slotByName(def: BlockDef, name: string): SlotDef | undefined {
  return (def.slots ?? []).find((s) => s.name === name);
}

function nestedSlots(def: BlockDef): SlotDef[] {
  return (def.slots ?? []).filter((s) => s.name !== 'title' && s.name !== 'body');
}

/**
 * Render a parsed component node back to its `:::name[label]{key="value"}` directive source, the
 * inverse of {@link parseComponent}.
 */
export function serializeComponent(def: BlockDef, values: ComponentValues): string {
  const fence = COLON.repeat(nestedSlots(def).length > 0 ? 4 : 3);

  const title = slotByName(def, 'title') ? (values.slots.title as string) ?? '' : '';
  // Escape brackets in the label so a `[` or `]` in the title does not break the directive label
  // grammar; remark un-escapes them back to literal text on parse, so readLabel recovers them.
  const label = title ? `[${title.replace(/\[/g, '\\[').replace(/\]/g, '\\]')}]` : '';

  const open = `${fence}${def.name}${label}${attrBlock(def, values)}`;

  const lines: string[] = [open];
  const body = slotByName(def, 'body') ? (values.slots.body as string) ?? '' : '';
  if (body) lines.push(body);

  for (const slot of nestedSlots(def)) {
    const raw = values.slots[slot.name];
    const content =
      slot.kind === 'repeatable'
        ? (Array.isArray(raw) ? raw : []).filter((i) => i !== '').map((i) => `- ${i}`).join('\n')
        : ((raw as string | undefined) ?? '');
    if (!content) continue;
    if (lines.length > 1) lines.push('');
    lines.push(`${COLON.repeat(3)}${slot.name}`, content, COLON.repeat(3));
  }

  lines.push(fence);
  return lines.join('\n');
}

/**
 * A component's `preview` sample as directive markdown, the string the renderer takes, or
 * `undefined` when the component declares no `preview`. A site walks its registry through this to
 * render one sample per component.
 * @public
 */
export function previewMarkdown(def: BlockDef): string | undefined {
  if (!def.preview) return undefined;
  return serializeComponent(def, previewValues(def));
}

// A minimal structural view of a mdast containerDirective node (mdast-util-directive shape).
interface DirectiveNode {
  type: 'containerDirective' | 'leafDirective' | 'textDirective';
  name: string;
  attributes?: Record<string, string | null> | null;
  children: RootContent[];
}

function isContainer(node: RootContent): node is RootContent & DirectiveNode {
  return (node as DirectiveNode).type === 'containerDirective';
}

// Pin the bullet to `-` so a markdown body or slot that uses dash bullets round-trips unchanged
// rather than drifting to remark-stringify's default `*`, which would silently mutate author content.
const toMd = unified().use(remarkDirective).use(remarkStringify, { bullet: '-' });

/** Render mdast children back to trimmed markdown text. */
function childrenToText(children: RootContent[]): string {
  const root: Root = { type: 'root', children };
  return String(toMd.stringify(root)).trim();
}

// Parse the markdown and find the component's opening container directive. The single seam
// parseComponent, componentRoundTripSafety, and parseComponentWithRawKeys build on, so one parse
// derives both the form values and the raw attribute keys.
function findComponentRoot(markdown: string, def: BlockDef): (RootContent & DirectiveNode) | undefined {
  const tree = unified().use(remarkParse).use(remarkDirective).parse(markdown) as Root;
  return tree.children.find(
    (c): c is RootContent & DirectiveNode => isContainer(c) && (c as DirectiveNode).name === def.name,
  );
}

// Build guided-form values from an already-found component root. Returns the empty base when the
// root is absent. `source` is the markdown the root was parsed from, which list items are sliced out of.
function valuesFromRoot(
  root: (RootContent & DirectiveNode) | undefined,
  def: BlockDef,
  source: string,
): ComponentValues {
  const values = emptyComponentValues(def);
  if (!root) return values;

  for (const [name, field] of Object.entries(def.attributes ?? {})) {
    const raw = root.attributes?.[name];
    if (field.type === 'boolean') values.attributes[name] = raw === 'true';
    else if (typeof raw === 'string') values.attributes[name] = raw;
  }

  const titleSlot = slotByName(def, 'title');
  const bodySlot = slotByName(def, 'body');
  const nested = nestedSlots(def);
  const nestedNames = new Set(nested.map((s) => s.name));

  const directChildren = root.children.filter(
    (c) => !(isContainer(c) && nestedNames.has((c as DirectiveNode).name)) && !isDirectiveLabel(c),
  );
  const nestedChildren = root.children.filter(
    (c): c is RootContent & DirectiveNode => isContainer(c) && nestedNames.has((c as DirectiveNode).name),
  );

  if (titleSlot) values.slots.title = readLabel(root) ?? '';
  if (bodySlot) values.slots.body = childrenToText(directChildren);

  for (const slot of nested) {
    const node = nestedChildren.find((c) => c.name === slot.name);
    if (!node) continue;
    if (slot.kind === 'repeatable') values.slots[slot.name] = readListItems(node.children, source);
    else values.slots[slot.name] = childrenToText(node.children);
  }

  return values;
}

// The raw attribute keys on an already-found component root, read from the parsed tree, so they
// are quote-aware where a regex over the source would not be.
function rawKeysFromRoot(root: (RootContent & DirectiveNode) | undefined): string[] {
  return Object.keys(root?.attributes ?? {});
}

/**
 * Parse a serialized component directive back into guided-form values, the inverse of
 *  {@link serializeComponent}. The grammar is reversible, so the editor can round-trip a
 *  saved directive through the form.
 */
export async function parseComponent(markdown: string, def: BlockDef): Promise<ComponentValues> {
  return valuesFromRoot(findComponentRoot(markdown, def), def, markdown);
}

/**
 * The result of {@link componentRoundTripSafety}: whether re-opening a placed block into the
 *  guided form and re-serializing it is provably lossless.
 */
export type RoundTripSafety =
  | { safe: true }
  | { safe: false; reason: 'unknown-attribute' | 'undeclared-child' | 'not-idempotent' | 'not-a-component' };

/**
 * Decide whether guided edit of this placed block is provably lossless. A block a person typed by
 *  hand can carry more than the schema models (an attribute the def does not list, a child container
 *  the def does not declare, slot content the form cannot represent stably), and parsing such a block
 *  into the form then re-serializing would silently drop it. The edit affordance is offered only when
 *  this returns `{ safe: true }`. Checks run in order and return the first failure:
 *
 *  1. `not-a-component`: the def's opening container is not present.
 *  2. `unknown-attribute`: the block carries an attribute key the def does not declare.
 *  3. `undeclared-child`: the root has a direct child container directive that is not a declared
 *     nested slot. Such a child would otherwise fold into the body slot and move on re-serialize.
 *  4. `not-idempotent`: `parse -> serialize -> parse` does not recover the same values.
 */
export async function componentRoundTripSafety(markdown: string, def: BlockDef): Promise<RoundTripSafety> {
  const root = findComponentRoot(markdown, def);
  if (!root) return { safe: false, reason: 'not-a-component' };

  const declaredKeys = new Set(Object.keys(def.attributes ?? {}));
  for (const key of rawKeysFromRoot(root)) {
    if (!declaredKeys.has(key)) return { safe: false, reason: 'unknown-attribute' };
  }

  const slotNames = new Set(nestedSlots(def).map((s) => s.name));
  for (const child of root.children) {
    if (isContainer(child) && !slotNames.has((child as DirectiveNode).name)) {
      return { safe: false, reason: 'undeclared-child' };
    }
  }

  // The values are plain strings, booleans, and string arrays in declared (object-key) order, so a
  // stable JSON.stringify is a sufficient deep-equal.
  const v1 = valuesFromRoot(root, def, markdown);
  const v2 = await parseComponent(serializeComponent(def, v1), def);
  if (JSON.stringify(v1) !== JSON.stringify(v2)) return { safe: false, reason: 'not-idempotent' };

  return { safe: true };
}

/**
 * Parse the component once and derive both the guided-form values and the raw attribute keys.
 *  Validation needs both, so this seam spares it the double parse that reading the values and
 *  the keys separately would cost.
 */
export async function parseComponentWithRawKeys(
  markdown: string,
  def: BlockDef,
): Promise<{ values: ComponentValues; rawKeys: string[] }> {
  const root = findComponentRoot(markdown, def);
  return { values: valuesFromRoot(root, def, markdown), rawKeys: rawKeysFromRoot(root) };
}

// A bare parse base: empty strings, false, and empty lists, with no attribute defaults applied. The
// `emptyValues` helper in registry.ts seeds form defaults instead, so it is deliberately not reused
// here; the parse must overwrite only the fields actually present in the markdown.
function emptyComponentValues(def: BlockDef): ComponentValues {
  const attributes: Record<string, string | boolean> = {};
  for (const [name, field] of Object.entries(def.attributes ?? {})) attributes[name] = field.type === 'boolean' ? false : '';
  const slots: Record<string, string | string[]> = {};
  for (const s of def.slots ?? []) slots[s.name] = s.kind === 'repeatable' ? [] : '';
  return { attributes, slots };
}

function readLabel(root: DirectiveNode): string | undefined {
  for (const child of root.children) {
    const p = child as { type: string; children?: RootContent[] };
    if (p.type !== 'paragraph' || !isDirectiveLabel(p)) continue;
    const kids = p.children ?? [];
    // When every label child is a plain text node, join the raw `.value`s. That keeps the pure-text
    // path identical to before, so a literal `[` or `]` in the title is not re-escaped by the
    // stringifier (serializeComponent already escapes brackets, and remark un-escapes them on parse).
    // When the label carries inline markdown (a link, bold, emphasis), the text-only join would drop
    // the markup, so stringify the children to recover the full inline source losslessly.
    if (kids.every((c) => (c as { type: string }).type === 'text')) {
      return kids.map((c) => (c as { value?: string }).value ?? '').join('');
    }
    return childrenToText(kids);
  }
  return undefined;
}

// Each item is the source text of its content, so an unedited item re-serializes to the same bytes.
// Re-stringifying the mdast would instead escape a bare `&`, `*`, or bracket. A multi-line item
// keeps the stringified form, which flattens it the way the single-string form field does and lets
// componentRoundTripSafety report it as not idempotent.
function readListItems(children: RootContent[], source: string): string[] {
  const list = children.find((c) => (c as { type: string }).type === 'list') as { children?: RootContent[] } | undefined;
  if (!list?.children) return [];
  return list.children.map((li) => {
    const kids = (li as { children?: RootContent[] }).children ?? [];
    const start = kids[0]?.position?.start.offset;
    const end = kids.at(-1)?.position?.end.offset;
    if (start !== undefined && end !== undefined) {
      const slice = source.slice(start, end);
      if (!slice.includes('\n')) return slice;
    }
    return childrenToText(kids);
  });
}
