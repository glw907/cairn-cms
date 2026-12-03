// cairn-cms: the remark step that stamps a parsed component directive with the hast data markers
// (data-primitive, data-slot, data-role, the data-attr<Key> set) rehype-dispatch.ts reads back to
// route it to its BlockRegistry entry's `render`. This is the mdast-to-hast handoff for every
// component in the render pipeline.
import type { Paragraph, PhrasingContent, Root, Text } from 'mdast';
import type { ContainerDirective, LeafDirective, TextDirective } from 'mdast-util-directive';
import { visit } from 'unist-util-visit';
import { dataAttrProp, type BlockRegistry } from './registry.js';

/** Whether a node is the `[label]` paragraph mdast-util-directive marks with `data.directiveLabel`. */
export function isDirectiveLabel(node: unknown): boolean {
  return Boolean((node as { data?: { directiveLabel?: boolean } }).data?.directiveLabel);
}

// Stamp data-slot on a child so the rehype dispatch partitioner can route it. For a nested
// container directive we also set hName so it renders as a <div> wrapper rather than being
// dropped as an unknown directive.
function markSlot(node: unknown, name: string): void {
  const n = node as { type?: string; data?: { hName?: string; hProperties?: Record<string, string> } };
  const data = n.data ?? (n.data = {});
  if (n.type === 'containerDirective') data.hName = 'div';
  data.hProperties = { ...(data.hProperties ?? {}), dataSlot: name };
}

// Reconstruct a directive's authored attribute block (`{#id .class key="value"}`).
// Accidental prose directives carry none, so this is almost always empty.
function serializeAttributes(attributes?: Record<string, string | null | undefined> | null): string {
  if (!attributes) return '';
  const tokens: string[] = [];
  for (const [key, value] of Object.entries(attributes)) {
    if (value == null) tokens.push(key);
    else if (key === 'id') tokens.push(`#${value}`);
    else if (key === 'class') for (const c of value.split(/\s+/).filter(Boolean)) tokens.push(`.${c}`);
    else tokens.push(`${key}="${value}"`);
  }
  return tokens.length ? `{${tokens.join(' ')}}` : '';
}

// The vocabulary is container-only (`:::name`). A text directive (`:name`) or
// leaf directive (`::name`) is therefore always an accidental colon in prose
// ("4:00", "9:30", "ratio 16:9") that micromark tokenized as a directive.
// Restore it to its literal source text so prose renders verbatim.
function restoreLiteral(node: TextDirective | LeafDirective): PhrasingContent[] {
  const marker = node.type === 'leafDirective' ? '::' : ':';
  const attrs = serializeAttributes(node.attributes);
  if (node.children.length === 0) {
    return [{ type: 'text', value: marker + node.name + attrs }];
  }
  const open: Text = { type: 'text', value: `${marker}${node.name}[` };
  const close: Text = { type: 'text', value: `]${attrs}` };
  return [open, ...(node.children as PhrasingContent[]), close];
}

// Stamp each registered container directive with data-* markers carrying its
// component name, icon, and role. No structure is built here; the rehype
// dispatcher rewrites the marked elements once their children are hast.
// Text and leaf directives are restored to literal text (accidental prose colons).
/**
 * Remark plugin that tags each registered directive node so the rehype dispatch can render it, leaving unknown directives untouched.
 */
export function remarkDirectiveStamp(registry: BlockRegistry) {
  const known = new Set(registry.names);
  return (tree: Root) => {
    visit(tree, 'containerDirective', (node: ContainerDirective) => {
      if (!known.has(node.name)) return;
      const def = registry.get(node.name);
      const attrs = node.attributes ?? {};
      const role = attrs.role || undefined;
      const iconKey = registry.iconField(node.name) ?? 'icon';
      let icon = attrs[iconKey] || undefined;
      if (!icon && role) icon = registry.defaultIcon(node.name, role);

      const properties: Record<string, string> = { dataPrimitive: node.name };
      if (role) properties.dataRole = role;
      // Carry every declared attribute to hast so the dispatch partitioner can build the
      // component context. The icon attribute uses the already-resolved `icon` (the author value
      // coerced through the same empty-is-absent rule above, or the defaultIconByRole default), so
      // a role default reaches the build through the one declared path and a blank `icon=` falls
      // back to that default the same way a missing one does. data-attr-<key> survives to the
      // element; build() consumes it and returns a fresh element, so the marker never reaches the
      // published DOM.
      for (const name of Object.keys(def?.attributes ?? {})) {
        const raw = name === iconKey ? icon : attrs[name];
        if (raw != null) properties[dataAttrProp(name)] = raw;
      }

      // mdast's shipped Data type carries no hName; the same local shape markSlot casts to.
      const data = (node.data ?? (node.data = {})) as { hName?: string; hProperties?: Record<string, unknown> };
      data.hName = 'div';
      data.hProperties = properties;

      // Mark the title label paragraph and the nested slot directives so they survive to hast
      // and the partitioner can find them. A slot named in the component schema (other than the
      // default body) is a nested container directive; the title is the directive [label].
      const slotNames = new Set((def?.slots ?? []).map((s) => s.name));
      for (const child of node.children) {
        if (isDirectiveLabel(child) && slotNames.has('title')) {
          markSlot(child, 'title');
        } else if (
          (child as { type?: string }).type === 'containerDirective' &&
          slotNames.has((child as { name: string }).name)
        ) {
          markSlot(child, (child as { name: string }).name);
        }
      }

      // A directive [label] that the component has no `title` slot to claim would otherwise fall
      // through as body content and render as a stray paragraph. Drop it.
      if (!slotNames.has('title')) {
        node.children = node.children.filter((child) => !isDirectiveLabel(child)) as typeof node.children;
      }
    });

    visit(tree, ['textDirective', 'leafDirective'], (node, index, parent) => {
      if (!parent || index == null) return;
      const literal = restoreLiteral(node as TextDirective | LeafDirective);
      if (node.type === 'leafDirective') {
        // Leaf directives sit at block level; wrap the restored text in a paragraph.
        const paragraph: Paragraph = { type: 'paragraph', children: literal };
        parent.children.splice(index, 1, paragraph);
      } else {
        parent.children.splice(index, 1, ...literal);
      }
      return index;
    });
  };
}
