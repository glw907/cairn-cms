// cairn-cms: the rehype step that turns a component directive's stamped hast markers (from
// remark-directives.ts) into the site's rendered markup, by looking up the directive's name in
// the BlockRegistry and calling its declared `render`. The small hast-reading helpers below
// back that render call.
import type { Root, Element, ElementContent } from 'hast';
import { dataAttrProp, type BlockContext, type BlockDef, type BlockRegistry } from './registry.js';

/** Narrow a hast node to an Element, false for a text node, a comment, or undefined. */
function isElement(node: ElementContent | undefined): node is Element {
  return !!node && node.type === 'element';
}

// hast Properties values are PropertyValue (string | number | boolean | array | null).
// Directive markers (dataPrimitive/dataRole/dataAttr<Key>) are always stamped as strings;
// this reads them back with that guarantee instead of casting at each call site.
/** Read a hast element property as a string, or undefined when it is absent or non-string. */
function strProp(node: Element, name: string): string | undefined {
  const value = node.properties?.[name];
  return typeof value === 'string' ? value : undefined;
}

// Recurse into a node's children, transforming any nested primitive sections
// (a grid inside a card, panels inside a split). Nested primitives never carry the
// entrance ordinal; only top-level ones do (stamped in the transformer below).
function transformChildren(children: ElementContent[], registry: BlockRegistry): ElementContent[] {
  return children.map((c) => {
    if (isElement(c) && c.properties?.dataPrimitive) return transformNode(c, registry);
    if (isElement(c)) c.children = transformChildren(c.children as ElementContent[], registry);
    return c;
  });
}

// Read a stamped attribute back into its typed value. Booleans arrive as the strings
// 'true'/'false'; everything else is the literal string the author wrote.
function readAttributes(node: Element, def: BlockDef): Record<string, string | boolean> {
  const out: Record<string, string | boolean> = {};
  for (const [name, field] of Object.entries(def.attributes ?? {})) {
    const value = strProp(node, dataAttrProp(name));
    if (value == null) continue;
    out[name] = field.type === 'boolean' ? value === 'true' : value;
  }
  return out;
}

// The title label paragraph carries data-slot="title"; build() wants its inline children, not
// the marked paragraph. Return the paragraph's children.
function stripSlotMarker(child: ElementContent): ElementContent[] {
  return isElement(child) ? (child.children as ElementContent[]) : [child];
}

// Split a component's stamped children into named slots and the default body. A child marked
// data-slot="title"/<name> routes to that slot; an unmarked child is body. A repeatable slot
// wraps a <ul>, so its items are that list's <li> children, one child-list per item.
function partitionSlots(node: Element): {
  slot(name: string): ElementContent[];
  items(name: string): ElementContent[][];
} {
  const named = new Map<string, ElementContent[]>();
  const body: ElementContent[] = [];
  for (const child of node.children as ElementContent[]) {
    const slotName = isElement(child) ? strProp(child, 'dataSlot') : undefined;
    if (slotName === 'title') named.set('title', stripSlotMarker(child));
    else if (slotName) named.set(slotName, [child]);
    else body.push(child);
  }
  return {
    slot(name: string): ElementContent[] {
      if (name === 'body') return body;
      const wrap = named.get(name);
      if (!wrap) return [];
      // For title we stored the label's children, so return them as-is. For a markdown or
      // inline named slot the wrapper <div> holds the rendered children; unwrap it.
      if (name === 'title') return wrap;
      const div = wrap[0];
      return isElement(div) ? (div.children as ElementContent[]) : wrap;
    },
    items(name: string): ElementContent[][] {
      const wrap = named.get(name);
      const div = wrap?.[0];
      if (!div || !isElement(div)) return [];
      const ul = (div.children as ElementContent[]).find((c) => isElement(c) && c.tagName === 'ul');
      if (!ul || !isElement(ul)) return [];
      return (ul.children as ElementContent[])
        .filter((li) => isElement(li) && li.tagName === 'li')
        .map((li) => (li as Element).children as ElementContent[]);
    },
  };
}

// Serialize a hydrate component's declared attributes into the island prop payload. A `number` field is
// coerced from its stamped string to a JSON number here; a `boolean` already arrived as a real boolean
// from readAttributes (which coerces 'true'/'false' upstream), and every other field stays the literal
// string the author wrote. The result is JSON.stringify-ed into data-cairn-props and parsed on the client.
function serializeIslandProps(
  def: BlockDef,
  attributes: Record<string, string | boolean>,
): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(attributes)) {
    const type = def.attributes?.[key]?.type;
    out[key] = type === 'number' && typeof value === 'string' ? Number(value) : value;
  }
  return out;
}

// The HTML serializer escapes only `"` and `&` in an attribute value, so a raw `<` or `>` from an
// author's text would reach the page. A theme that splits rendered HTML with a scanner can read that
// `>` as a tag's end. JSON's `\u003c` and `\u003e` escapes keep both out, and `JSON.parse` on the
// client reads the original characters back.
function escapeAngles(json: string): string {
  return json.replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
}

// Wrap a hydrate component's static fallback in its island boundary. The boundary carries the directive
// name and the JSON prop payload; a 'visible' island also carries data-cairn-hydrate="visible". The
// boundary attributes are inert data-* and survive both the sanitize floor (this runs after it) and the
// sink guard (which strips only style/on*). The fallback is build()'s no-JS, first-paint representation.
function islandBoundary(
  name: string,
  def: BlockDef,
  attributes: Record<string, string | boolean>,
  fallback: Element,
): Element {
  const properties: Record<string, string> = {
    dataCairnIsland: name,
    dataCairnProps: escapeAngles(JSON.stringify(serializeIslandProps(def, attributes))),
  };
  if (def.hydrate === 'visible') properties.dataCairnHydrate = 'visible';
  return { type: 'element', tagName: 'div', properties, children: [fallback] };
}

function transformNode(node: Element, registry: BlockRegistry): Element {
  node.children = transformChildren(node.children as ElementContent[], registry);
  const name = strProp(node, 'dataPrimitive');
  const def = name ? registry.get(name) : undefined;
  if (!def) return node;
  const parts = partitionSlots(node);
  const attributes = readAttributes(node, def);
  const ctx: BlockContext = {
    attributes,
    slot: parts.slot,
    items: parts.items,
    attr: (key) => {
      const value = attributes[key];
      return typeof value === 'string' ? value : undefined;
    },
    node,
  };
  const built = def.build(ctx);
  return def.hydrate ? islandBoundary(name!, def, ctx.attributes, built) : built;
}

/**
 * Rehype transformer: dispatch each stamped element through its registry `build`
 *  fn. Each top-level primitive gets a `data-rise` attribute carrying its
 *  document-order index (0, 1, 2, …); the site's CSS maps that ordinal to an
 *  entrance delay. The index is inert, so a consumer's sanitize floor can keep
 *  `data-rise` while dropping `style`. Nested primitives never get it. Non-primitive
 *  content (lede, intro paragraphs, the page-toc nav) passes through untouched.
 */
export function rehypeDispatch(registry: BlockRegistry) {
  return (tree: Root) => {
    let idx = 0;
    tree.children = (tree.children as ElementContent[]).map((child) => {
      if (isElement(child) && child.properties?.dataPrimitive) {
        const el = transformNode(child, registry);
        el.properties = { ...el.properties, dataRise: String(idx++) };
        return el;
      }
      if (isElement(child)) child.children = transformChildren(child.children as ElementContent[], registry);
      return child;
    });
  };
}
