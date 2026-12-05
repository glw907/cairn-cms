import { describe, expect, it } from 'vitest';
import { parseMdast } from '../../lib/content/parse-mdast.js';

const TABLE = '| a | b |\n| - | - |\n| 1 | 2 |\n';
const DIRECTIVE = '::include{fragment="hours"}\n';

const types = (markdown: string, options?: Parameters<typeof parseMdast>[1]) =>
  parseMdast(markdown, options).children.map((node) => node.type);

describe('parseMdast', () => {
  it('reads a table only with gfm on', () => {
    expect(types(TABLE, { gfm: true })).toEqual(['table']);
    expect(types(TABLE)).toEqual(['paragraph']);
    expect(types(TABLE, { directives: true })).toEqual(['paragraph']);
  });

  it('reads a directive only with directives on', () => {
    expect(types(DIRECTIVE, { gfm: true, directives: true })).toEqual(['leafDirective']);
    expect(types(DIRECTIVE)).toEqual(['paragraph']);
    expect(types(DIRECTIVE, { gfm: true })).toEqual(['paragraph']);
  });

  it('reads a directive without gfm', () => {
    expect(types(DIRECTIVE, { directives: true })).toEqual(['leafDirective']);
    expect(types(TABLE, { directives: true })).toEqual(['paragraph']);
  });
});
