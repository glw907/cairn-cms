import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse, parseCss } from 'svelte/compiler';

// A Svelte scoped rule adds to a daisyUI component of the same name and does not replace it, so
// the component's unrestated properties still apply to the element. A scoped `.step` once picked up
// daisyUI's `content: counter(step)` and broke its panel at every width.

const ROOT = join(import.meta.dirname, '..', '..', '..');
const DAISY_DIR = join(ROOT, 'node_modules/daisyui/components');

interface Exemption {
  file: string;
  className: string;
}

// Each shares a daisyUI name and renders correctly today.
const EXEMPTIONS: Exemption[] = [
  { file: 'src/lib/admin/HelpHome.svelte', className: 'card' },
  { file: 'src/lib/admin/HelpHome.svelte', className: 'kbd' },
];

/**
 * Collects the class names a Svelte CSS AST styles. It leaves out what `:global` unscopes, and the
 * argument of `:not()`, which names a class as a condition and gives it no style.
 */
function collectClasses(node: unknown, found: Set<string>): void {
  if (Array.isArray(node)) {
    for (const child of node) collectClasses(child, found);
    return;
  }
  if (!node || typeof node !== 'object') return;
  const entry = node as Record<string, unknown>;
  if (entry.type === 'PseudoClassSelector' && (entry.name === 'global' || entry.name === 'not')) return;
  if (entry.type === 'ClassSelector') found.add(entry.name as string);
  if (entry.type === 'ComplexSelector') {
    // Everything after a bare `:global` in a selector is global.
    for (const simple of simpleSelectors(entry)) {
      if (isBareGlobal(simple)) return;
      collectClasses(simple, found);
    }
    return;
  }
  if (entry.type === 'Rule' && opensGlobalBlock(entry)) {
    collectClasses(entry.prelude, found);
    return;
  }
  for (const value of Object.values(entry)) collectClasses(value, found);
}

function simpleSelectors(complex: unknown): Record<string, unknown>[] {
  const { children } = complex as { children: { selectors: Record<string, unknown>[] }[] };
  return children.flatMap((relative) => relative.selectors);
}

function isBareGlobal(simple: Record<string, unknown>): boolean {
  return simple.type === 'PseudoClassSelector' && simple.name === 'global' && !simple.args;
}

function opensGlobalBlock(rule: Record<string, unknown>): boolean {
  const prelude = rule.prelude as { children: unknown[] };
  return prelude.children.every((complex) => simpleSelectors(complex).some(isBareGlobal));
}

function daisyClassNames(): Set<string> {
  const found = new Set<string>();
  for (const file of readdirSync(DAISY_DIR).filter((name) => name.endsWith('.css'))) {
    collectClasses(parseCss(readFileSync(join(DAISY_DIR, file), 'utf8')), found);
  }
  // An escaped name is a responsive variant (`sm\:alert`), which would pad the count below.
  return new Set([...found].filter((name) => !name.includes('\\')));
}

function scopedClassNames(source: string): Set<string> {
  const found = new Set<string>();
  collectClasses(parse(source, { modern: true }).css?.children ?? [], found);
  return found;
}

/** Compares each source's scoped classes with `taken`, and reports the exemptions that matched nothing. */
function judge(sources: Record<string, string>, taken: Set<string>, exemptions: Exemption[]) {
  const collisions: string[] = [];
  const unused = new Set(exemptions);
  for (const [file, source] of Object.entries(sources)) {
    for (const className of scopedClassNames(source)) {
      if (!taken.has(className)) continue;
      const exemption = exemptions.find((e) => e.file === file && e.className === className);
      if (exemption) unused.delete(exemption);
      else collisions.push(`${file}: .${className}`);
    }
  }
  return { collisions, unused: [...unused] };
}

function librarySources(): Record<string, string> {
  const files = readdirSync(join(ROOT, 'src/lib'), { recursive: true, encoding: 'utf8' }).filter((name) =>
    name.endsWith('.svelte'),
  );
  return Object.fromEntries(files.map((name) => [`src/lib/${name}`, readFileSync(join(ROOT, 'src/lib', name), 'utf8')]));
}

const daisy = daisyClassNames();
const component = (css: string) => `<div></div>\n<style>\n${css}\n</style>\n`;

describe('scoped class names', () => {
  it('reads at least 600 daisyUI class names', () => {
    expect(daisy.size).toBeGreaterThanOrEqual(600);
    expect([...daisy]).toEqual(expect.arrayContaining(['btn', 'card', 'kbd', 'step', 'steps']));
  });

  it('fails a scoped class that shares a daisyUI class name', () => {
    const sources = {
      'a.svelte': component('.step { color: red; }'),
      'b.svelte': component('@media (min-width: 40rem) { .wrap > .btn:hover { color: red; } }'),
      'c.svelte': component('.wrap { &:has(.card) { color: red; } }'),
    };
    expect(judge(sources, daisy, []).collisions).toEqual(['a.svelte: .step', 'b.svelte: .btn', 'c.svelte: .card']);
  });

  it('passes a scoped class daisyUI does not define', () => {
    const sources = {
      'a.svelte': component(
        [
          '.start-step { color: red; }',
          '.start-step :global(.btn) { color: red; }',
          '.start-step :global .card { color: red; }',
          ':global { .kbd { color: red; } }',
          '.start-step:not(.dropdown-open) { color: red; }',
        ].join('\n'),
      ),
    };
    expect(judge(sources, daisy, []).collisions).toEqual([]);
  });

  it('passes the library with its named exemptions', () => {
    expect(judge(librarySources(), daisy, EXEMPTIONS)).toEqual({ collisions: [], unused: [] });
  });

  it('does not exempt the same class in another file', () => {
    const sources = { 'other.svelte': component('.card { color: red; }') };
    const exemptions = [{ file: 'named.svelte', className: 'card' }];
    expect(judge(sources, daisy, exemptions).collisions).toEqual(['other.svelte: .card']);
  });

  it('fails an exemption nothing matches', () => {
    const sources = { 'named.svelte': component('.start-card { color: red; }') };
    const exemptions = [{ file: 'named.svelte', className: 'card' }];
    expect(judge(sources, daisy, exemptions).unused).toEqual(exemptions);
  });
});
