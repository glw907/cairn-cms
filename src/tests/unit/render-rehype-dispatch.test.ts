import { describe, it, expect } from 'vitest';
import { h } from 'hastscript';
import type { Root, Element, ElementContent } from 'hast';
import { rehypeDispatch } from '../../lib/render/rehype-dispatch.js';
import { defineRegistry } from '../../lib/render/registry.js';
import type { BlockContext } from '../../lib/render/registry.js';

// Local fixture helper: pull the <h2> out as a .card-title and wrap it in an
// .cairn-head row. The engine no longer ships a heading-sniffing splitHead, so the
// fixture builds its own head from the stamped section.
function fixtureHead(node: Element): { head: Element; rest: ElementContent[] } {
  const children = node.children as ElementContent[];
  const i = children.findIndex((c) => c.type === 'element' && c.tagName === 'h2');
  const h2 = children[i] as Element;
  h2.properties = { ...h2.properties, className: ['card-title'] };
  const rest = children.filter((_, j) => j !== i);
  return { head: h('div', { className: ['cairn-head'] }, [h2]), rest };
}

// Local fixture copy of the retired cardShell:
// `<section class=…><div class="card-body">…</div></section>`.
function fixtureCardShell(classes: string[], body: ElementContent[]): Element {
  return h('section', { className: classes }, [h('div', { className: ['card-body'] }, body)]);
}

const reg = defineRegistry({
  blocks: [
    {
      name: 'card',
      label: '',
      description: '',
      insertTemplate: '',
      build: (ctx) => {
        const { head, rest } = fixtureHead(ctx.node);
        return fixtureCardShell(['card'], [head, h('div', { className: ['section-body'] }, rest)]);
      },
    },
  ],
});

describe('rehypeDispatch', () => {
  it('dispatches a stamped element through its registry build fn', () => {
    const tree: Root = {
      type: 'root',
      children: [h('div', { dataPrimitive: 'card' }, [h('h2', ['Title']), h('p', ['Body'])])],
    } as Root;
    rehypeDispatch(reg)(tree);
    const section = tree.children[0] as {
      tagName: string;
      children: { children: { properties: { className: string[] } }[] }[];
    };
    expect(section.tagName).toBe('section');
    // section > div.card-body > [div.cairn-head, div.section-body]
    const cardBody = section.children[0];
    expect(cardBody.children[0].properties.className).toContain('cairn-head');
  });

  it('stamps a data-rise ordinal on top-level primitives in document order', () => {
    const tree: Root = {
      type: 'root',
      children: [
        h('div', { dataPrimitive: 'card' }, [h('h2', ['First'])]),
        h('p', ['interleaved non-primitive']),
        h('div', { dataPrimitive: 'card' }, [h('h2', ['Second'])]),
      ],
    } as Root;
    rehypeDispatch(reg)(tree);
    const first = tree.children[0] as { properties: { dataRise?: string } };
    const second = tree.children[2] as { properties: { dataRise?: string } };
    // The index counts primitives only, so the interleaved <p> does not bump it.
    expect(first.properties.dataRise).toBe('0');
    expect(second.properties.dataRise).toBe('1');
  });

  const islandReg = defineRegistry({
    blocks: [
      {
        name: 'converter',
        label: '',
        description: '',
        hydrate: true,
        attributes: {
          from: { type: 'text', label: 'From' },
          rate: { type: 'number', label: 'Rate' },
        },
        build: () => h('p', { className: ['fallback'] }, ['1 mi = 1.609 km']),
      },
      {
        name: 'tabs',
        label: '',
        description: '',
        hydrate: 'visible',
        attributes: { active: { type: 'text', label: 'Active' } },
        build: () => h('div', { className: ['fallback'] }, ['tab']),
      },
    ],
  });

  it('wraps a hydrate component build output in an island boundary with typed props', () => {
    const tree: Root = {
      type: 'root',
      children: [h('div', { dataPrimitive: 'converter', dataAttrFrom: 'mi', dataAttrRate: '1.609' }, [])],
    } as Root;
    rehypeDispatch(islandReg)(tree);
    const boundary = tree.children[0] as Element;
    expect(boundary.tagName).toBe('div');
    expect(boundary.properties?.dataCairnIsland).toBe('converter');
    // number field coerced to a JSON number; text field stays a string
    expect(JSON.parse(boundary.properties?.dataCairnProps as string)).toEqual({ from: 'mi', rate: 1.609 });
    // the build() output is the boundary's only child (the no-JS fallback)
    const fallback = (boundary.children as Element[])[0];
    expect(fallback.properties?.className).toContain('fallback');
    // top-level entrance ordinal lands on the wrapper
    expect(boundary.properties?.dataRise).toBe('0');
    // an eager island carries no visible marker
    expect(boundary.properties?.dataCairnHydrate).toBeUndefined();
  });

  // A raw `>` in the attribute lets a theme that splits rendered HTML with a scanner end a tag early.
  it('escapes < and > in serialized island props', () => {
    const from = '"><img src=x onerror=alert(1)> & </div>';
    const tree: Root = {
      type: 'root',
      children: [h('div', { dataPrimitive: 'converter', dataAttrFrom: from, dataAttrRate: '1' }, [])],
    } as Root;
    rehypeDispatch(islandReg)(tree);
    const props = (tree.children[0] as Element).properties?.dataCairnProps as string;
    expect(props).not.toMatch(/[<>]/);
    expect(JSON.parse(props)).toEqual({ from, rate: 1 });
  });

  it("marks a 'visible' island with data-cairn-hydrate", () => {
    const tree: Root = {
      type: 'root',
      children: [h('div', { dataPrimitive: 'tabs', dataAttrActive: 'one' }, [])],
    } as Root;
    rehypeDispatch(islandReg)(tree);
    const boundary = tree.children[0] as Element;
    expect(boundary.properties?.dataCairnHydrate).toBe('visible');
  });

  // The engine serializes the island's props from `ctx.attributes` after `build()` returns, so a
  // build that reassigns the context's attributes decides what reaches `data-cairn-props`.
  const rebuildReg = defineRegistry({
    blocks: [
      {
        name: 'clears',
        label: '',
        description: '',
        hydrate: true,
        attributes: { message: { type: 'text', label: 'Message' } },
        build: (ctx) => {
          ctx.attributes = {};
          return h('p', ['gone']);
        },
      },
      {
        name: 'trims',
        label: '',
        description: '',
        hydrate: true,
        attributes: {
          message: { type: 'text', label: 'Message' },
          rate: { type: 'number', label: 'Rate' },
        },
        build: (ctx) => {
          ctx.attributes = { rate: ctx.attributes.rate ?? '' };
          return h('p', ['kept']);
        },
      },
    ],
  });

  it('serializes the attributes a build() cleared, not the ones the author wrote', () => {
    const tree: Root = {
      type: 'root',
      children: [h('div', { dataPrimitive: 'clears', dataAttrMessage: 'secret text' }, [])],
    } as Root;
    rehypeDispatch(rebuildReg)(tree);
    const boundary = tree.children[0] as Element;
    expect(boundary.properties?.dataCairnProps).toBe('{}');
    expect(JSON.stringify(tree)).not.toContain('secret text');
  });

  it('serializes the attributes a build() replaced, coercing a number field from the new object', () => {
    const tree: Root = {
      type: 'root',
      children: [
        h('div', { dataPrimitive: 'trims', dataAttrMessage: 'secret text', dataAttrRate: '2.5' }, []),
      ],
    } as Root;
    rehypeDispatch(rebuildReg)(tree);
    const boundary = tree.children[0] as Element;
    expect(JSON.parse(boundary.properties?.dataCairnProps as string)).toEqual({ rate: 2.5 });
  });

  it('leaves a non-hydrate component unwrapped', () => {
    const tree: Root = {
      type: 'root',
      children: [h('div', { dataPrimitive: 'card' }, [h('h2', ['Title']), h('p', ['Body'])])],
    } as Root;
    rehypeDispatch(reg)(tree); // `reg` is the existing top-of-file card registry
    expect((tree.children[0] as Element).properties?.dataCairnIsland).toBeUndefined();
  });
});

function ctxWith(attributes: Record<string, string | boolean>): BlockContext {
  return {
    attributes,
    slot: () => [],
    items: () => [],
    attr: (key) => {
      const value = attributes[key];
      return typeof value === 'string' ? value : undefined;
    },
    node: { type: 'element', tagName: 'div', properties: {}, children: [] },
  };
}

describe('ctx.attr', () => {
  it('returns a string attribute value', () => {
    expect(ctxWith({ icon: 'leaf' }).attr('icon')).toBe('leaf');
  });
  it('returns undefined for a boolean attribute', () => {
    expect(ctxWith({ wide: true }).attr('wide')).toBeUndefined();
  });
  it('returns undefined for an absent attribute', () => {
    expect(ctxWith({}).attr('icon')).toBeUndefined();
  });
});

// headRow's own unit coverage moved with it, to src/tests/unit/stock-render.test.ts; it lives in
// src/lib/stock/render.ts, not in the render layer this suite proves.
