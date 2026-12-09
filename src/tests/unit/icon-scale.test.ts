import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseComponent } from '../../lib/audit/markup.js';
import { walk } from '../../../scripts/walk-files.mjs';

// The admin's icon scale: every Lucide glyph renders at 12, 14, 16, 20, 24, or 32px, written as
// Tailwind's spacing steps 3, 3.5, 4, 5, 6, and 8. A size between steps drifts the admin's optical
// rhythm one icon at a time, so this test reads every icon tag the admin and the toolkit render.
// It reads the markup through cairn-audit's svelte/compiler substrate, so a tag that spans lines,
// a bound class, or a class written in a template literal reads the same as a plain one.
const SCALE = new Set(['3', '3.5', '4', '5', '6', '8']);
const DIRS = ['src/lib/admin', 'src/lib/admin-toolkit'];
const STEP = /^(size|h|w)-([\d.]+)$/;

type IconTag = { file: string; line: number; name: string; size: string | null };

/** Returns each component tag whose name ends in `Icon`, with the size its class list gives it. */
function readIconTags(source: string, file = '<inline>'): IconTag[] {
  const parsed = parseComponent(file, source);
  return parsed.nodes
    .filter((node) => node.name?.endsWith('Icon') && node.attributes)
    .map((node) => ({
      file,
      line: node.startLine,
      name: node.name as string,
      size: readSize(parsed.classTokens.filter((token) => token.elementStart === node.start).map((token) => token.value)),
    }));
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

const tree = DIRS.flatMap((dir) => walk(dir, (name) => name.endsWith('.svelte'))).flatMap((file) =>
  readIconTags(readFileSync(file, 'utf8'), file),
);

describe('the admin icon scale', () => {
  it('reads an icon tag that spans several lines', () => {
    const tags = readIconTags(`<CheckIcon
      class="h-4 w-4"
      onclick={() => a > b}
      aria-hidden="true"
    />`);
    expect(tags).toEqual([{ file: '<inline>', line: 1, name: 'CheckIcon', size: '4' }]);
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

  it('reads at least 177 icons in the admin and the toolkit', () => {
    expect(tree.length).toBeGreaterThanOrEqual(177);
  });

  it('passes the admin and the toolkit', () => {
    expect(offScale(tree)).toEqual([]);
  });
});
