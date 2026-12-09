import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseComponent, type ParsedComponent } from '../../lib/audit/markup.js';
import { walk } from '../../../scripts/walk-files.mjs';

// The admin's icon scale: every Lucide glyph renders at 12, 14, 16, 20, 24, or 32px, written as
// Tailwind's spacing steps 3, 3.5, 4, 5, 6, and 8. A size between steps drifts the admin's optical
// rhythm one icon at a time, so this test reads every icon tag the admin and the toolkit render.
// It reads the markup through cairn-audit's svelte/compiler substrate, so a tag that spans lines,
// a bound class, or a class written in a template literal reads the same as a plain one.
// A size has one written form, `size-N`, and an icon is a Lucide component: the only inline SVGs
// are the ones named below, which are art or site-supplied data.
const SCALE = new Set(['3', '3.5', '4', '5', '6', '8']);
const DIRS = ['src/lib/admin', 'src/lib/admin-toolkit'];
const STEP = /^(size|h|w)-([\d.]+)$/;
const PAIR_STEP = /^[hw]-[\d.]+$/;
const ICON_TAG = /(Icon|\.icon)$/;
/** How many inline `<svg` elements each file may draw. */
const NAMED_SVGS: Record<string, number> = {
  'src/lib/admin-toolkit/CairnLogo.svelte': 1, // the brand mark
  'src/lib/admin/ComponentInsertDialog.svelte': 1, // a block's glyph, from the site's icon set
  'src/lib/admin/HelpHome.svelte': 1, // the stone-stack drawing on the empty start card
  'src/lib/admin/IconPicker.svelte': 1, // a glyph from the site's icon set
};

type IconTag = { file: string; line: number; name: string; size: string | null; pair: boolean };

/** Returns each component tag named `*Icon` or `*.icon`, with the size its class list gives it. */
function readIconTags(source: string, file = '<inline>'): IconTag[] {
  return iconTags(parseComponent(file, source), file);
}

function iconTags(parsed: ParsedComponent, file: string): IconTag[] {
  return parsed.nodes
    .filter((node) => ICON_TAG.test(node.name ?? '') && node.attributes)
    .map((node) => {
      const classes = parsed.classTokens.filter((token) => token.elementStart === node.start).map((token) => token.value);
      return {
        file,
        line: node.startLine,
        name: node.name as string,
        size: readSize(classes),
        pair: classes.some((value) => PAIR_STEP.test(value)),
      };
    });
}

/**
 * Reads an icon's size from its class tokens: `size-N`, or an `h-N w-N` pair in either order with
 * one value. A pair that disagrees reads as `h-N/w-M`, off the scale by construction. A
 * variant-prefixed class (`sm:h-5`) is not the base size, and the exact match skips it.
 */
function readSize(classes: string[]): string | null {
  const steps = new Map<string, string>();
  for (const value of classes) {
    const match = STEP.exec(value);
    if (match) steps.set(match[1], match[2]);
  }
  const size = steps.get('size');
  if (size) return size;
  const h = steps.get('h');
  const w = steps.get('w');
  if (h && w) return h === w ? h : `h-${h}/w-${w}`;
  return null;
}

/** Returns a line for each icon with no size or a size off the scale. */
function offScale(tags: IconTag[]): string[] {
  return tags
    .filter((tag) => tag.size === null || !SCALE.has(tag.size))
    .map((tag) => `${tag.file}:${tag.line} <${tag.name}> ${tag.size === null ? 'has no size' : `is ${tag.size}`}`);
}

/** Returns a line for each icon whose size is written with `h-N` or `w-N`. */
function pairSized(tags: IconTag[]): string[] {
  return tags.filter((tag) => tag.pair).map((tag) => `${tag.file}:${tag.line} <${tag.name}> is not written size-N`);
}

function countSvgs(parsed: ParsedComponent): number {
  return parsed.nodes.filter((node) => node.name === 'svg').length;
}

/** Returns a line for each file whose inline SVG count differs from the count `named` allows it. */
function svgDrift(found: Record<string, number>, named: Record<string, number>): string[] {
  return [...new Set([...Object.keys(found), ...Object.keys(named)])]
    .filter((file) => (found[file] ?? 0) !== (named[file] ?? 0))
    .map((file) => `${file} draws ${found[file] ?? 0} inline svg, named ${named[file] ?? 0}`);
}

const files = DIRS.flatMap((dir) => walk(dir, (name) => name.endsWith('.svelte'))).map((file) => ({
  file,
  parsed: parseComponent(file, readFileSync(file, 'utf8')),
}));
const tree = files.flatMap(({ file, parsed }) => iconTags(parsed, file));
const svgs = Object.fromEntries(files.map(({ file, parsed }) => [file, countSvgs(parsed)]));

describe('the admin icon scale', () => {
  it('reads an icon tag that spans several lines', () => {
    const tags = readIconTags(`<CheckIcon
      class="h-4 w-4"
      onclick={() => a > b}
      aria-hidden="true"
    />`);
    expect(tags).toEqual([{ file: '<inline>', line: 1, name: 'CheckIcon', size: '4', pair: true }]);
  });

  it('reads a size written as a pair in either order or as size-N', () => {
    const tags = readIconTags(
      '<XIcon class="h-3.5 w-3.5" /> <XIcon class="text-muted w-5 h-5" /> <XIcon class="size-8 flex-none" /> <item.TabIcon class={`size-6 ${tone}`} />',
    );
    expect(tags.map((tag) => tag.size)).toEqual(['3.5', '5', '8', '6']);
    expect(offScale(tags)).toEqual([]);
  });

  it('fails an icon sized off the scale', () => {
    const tags = readIconTags('<XIcon class="h-7 w-7" /><XIcon class="h-4 w-5" /><XIcon class="size-2.5" />');
    expect(offScale(tags)).toEqual([
      '<inline>:1 <XIcon> is 7',
      '<inline>:1 <XIcon> is h-4/w-5',
      '<inline>:1 <XIcon> is 2.5',
    ]);
  });

  it('fails an icon with no size', () => {
    const tags = readIconTags('<XIcon aria-hidden="true" />\n<XIcon class="sm:h-4 sm:w-4" />');
    expect(offScale(tags)).toEqual(['<inline>:1 <XIcon> has no size', '<inline>:2 <XIcon> has no size']);
  });

  it('fails an icon sized with a height and width pair', () => {
    const tags = readIconTags('<XIcon class="h-4 w-4" />\n<item.icon class="w-5" />\n<XIcon class="size-4" />');
    expect(pairSized(tags)).toEqual([
      '<inline>:1 <XIcon> is not written size-N',
      '<inline>:2 <item.icon> is not written size-N',
    ]);
  });

  it('fails an inline svg outside the named list', () => {
    const found = { 'a.svelte': countSvgs(parseComponent('a.svelte', '<svg></svg>\n<span><svg /></span>')), 'b.svelte': 1 };
    expect(svgDrift(found, { 'a.svelte': 1 })).toEqual([
      'a.svelte draws 2 inline svg, named 1',
      'b.svelte draws 1 inline svg, named 0',
    ]);
  });

  it('fails a named inline svg that is gone', () => {
    expect(svgDrift({}, { 'a.svelte': 1 })).toEqual(['a.svelte draws 0 inline svg, named 1']);
  });

  it('reads at least 177 icons in the admin and the toolkit', () => {
    expect(tree.length).toBeGreaterThanOrEqual(177);
  });

  it('passes the admin and the toolkit', () => {
    expect(offScale(tree)).toEqual([]);
    expect(pairSized(tree)).toEqual([]);
    expect(svgDrift(svgs, NAMED_SVGS)).toEqual([]);
  });
});
