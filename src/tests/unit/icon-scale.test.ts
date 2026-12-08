import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// The admin's icon scale: every Lucide glyph renders at 12, 14, 16, 20, 24, or 32px, written as
// Tailwind's spacing steps 3, 3.5, 4, 5, 6, and 8. A size between steps drifts the admin's optical
// rhythm one icon at a time, so this test reads every icon tag the admin and the toolkit render.
const SCALE = new Set(['3', '3.5', '4', '5', '6', '8']);
const DIRS = ['src/lib/admin', 'src/lib/admin-toolkit'];

type IconTag = { file: string; line: number; name: string; size: string | null };

/** Returns each tag whose component name ends in `Icon`, its attributes read across lines. */
function readIconTags(source: string, file = '<inline>'): IconTag[] {
  const tags: IconTag[] = [];
  const open = /<([A-Za-z][\w.]*Icon)(?=[\s/>])/g;
  for (const match of source.matchAll(open)) {
    const start = match.index + match[0].length;
    const attrs = readAttributes(source, start);
    tags.push({
      file,
      line: source.slice(0, match.index).split('\n').length,
      name: match[1],
      size: readSize(attrs),
    });
  }
  return tags;
}

/** Reads from just past a tag name to its closing `>`, skipping quoted text and `{...}` blocks. */
function readAttributes(source: string, from: number): string {
  let depth = 0;
  let quote: string | null = null;
  for (let i = from; i < source.length; i++) {
    const c = source[i];
    if (quote) {
      if (c === quote) quote = null;
    } else if (c === '"' || c === "'" || c === '`') {
      quote = c;
    } else if (c === '{') {
      depth++;
    } else if (c === '}') {
      depth--;
    } else if (c === '>' && depth === 0) {
      return source.slice(from, i);
    }
  }
  return source.slice(from);
}

/**
 * Reads an icon's size from its class list: `size-N`, or an `h-N w-N` pair in either order with one
 * value. A pair that disagrees reads as `h-N/w-M`, off the scale by construction. Variant-prefixed
 * classes (`sm:h-5`) are not the base size and are skipped.
 */
function readSize(attrs: string): string | null {
  const classAttr = attrs.match(/\bclass=("[^"]*"|\{[^}]*\})/)?.[1] ?? '';
  const step = (prefix: string) => classAttr.match(new RegExp(`(?:^|[\\s"'\`{])${prefix}-([\\d.]+)(?=[\\s"'\`}]|$)`))?.[1];
  const size = step('size');
  if (size) return size;
  const h = step('h');
  const w = step('w');
  if (h && w) return h === w ? h : `h-${h}/w-${w}`;
  return null;
}

/** Returns a line for each icon with no size or a size off the scale. */
function offScale(tags: IconTag[]): string[] {
  return tags
    .filter((tag) => tag.size === null || !SCALE.has(tag.size))
    .map((tag) => `${tag.file}:${tag.line} <${tag.name}> ${tag.size === null ? 'has no size' : `is ${tag.size}`}`);
}

function readTree(): IconTag[] {
  return DIRS.flatMap((dir) =>
    readdirSync(dir)
      .filter((name) => name.endsWith('.svelte'))
      .flatMap((name) => {
        const file = join(dir, name);
        return readIconTags(readFileSync(file, 'utf8'), file);
      }),
  );
}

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
    expect(readTree().length).toBeGreaterThanOrEqual(177);
  });

  it('passes the admin and the toolkit', () => {
    expect(offScale(readTree())).toEqual([]);
  });
});
