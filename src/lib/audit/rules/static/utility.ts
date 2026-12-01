// The class-token syntax the markup-family rules prefilter on. A Tailwind class is a chain of
// variant prefixes followed by the utility itself (`sm:hover:text-sm`), and every prefilter here
// used to be anchored at the start of the WHOLE token, so a responsive or state variant hid a
// utility the compiled sheet resolves identically to its unprefixed form. The admin already writes
// ~100 variant-prefixed tokens, so this is the idiom, not an edge case.
// The module also holds the helpers more than one rule family shares, such as the log-call pattern.
import type { ParsedComponent } from '../../markup.js';
import type { StaticRuleContext } from '../../types.js';

/** Matches the `<ident>.info(`, `.warn(`, or `.error(` head of a log call, the span the log rules scan. */
export const LOG_CALL = /[A-Za-z_$][\w$]*\.(?:info|warn|error)\(/g;

/**
 * The utility a class token names, with its variant prefixes removed. Only a colon outside brackets
 * and parentheses separates a variant, so an arbitrary value or property that carries a colon
 * (`text-[color:red]`, `[font-size:1.375rem]`, `supports-[display:grid]:flex`) keeps it.
 */
export function utilityBase(token: string): string {
  let base = 0;
  let depth = 0;
  for (let i = 0; i < token.length; i++) {
    const ch = token[i];
    if (ch === '[' || ch === '(') depth++;
    else if (ch === ']' || ch === ')') depth = Math.max(0, depth - 1);
    else if (ch === ':' && depth === 0) base = i + 1;
  }
  return token.slice(base);
}

/**
 * The values the built sheet gives a class token for one CSS property, empty when the sheet
 * compiles no such declaration. A rule resolves a token's real value this way rather than reading
 * the bracket text it was written with: the compiled declaration is what ships, and it normalizes
 * the notations a source-text match treats as different values (`.4375rem` and `0.4375rem`,
 * `+7px` and `7px`, `7Px` and `7px`).
 */
export function compiledValues(
  ctx: StaticRuleContext,
  token: string,
  property: (name: string) => boolean
): string[] {
  return ctx.sheet
    .declarations(token)
    .filter((decl) => property(decl.property))
    .map((decl) => decl.value);
}

/**
 * The class tokens written on one element, grouped by the element's start offset. A rule that
 * passes `normalize` (`utilityBase`, say) reads each token through it, so a variant-prefixed class
 * groups under its base.
 */
export function classesByElement(
  file: ParsedComponent,
  normalize?: (token: string) => string
): Map<number, Set<string>> {
  const map = new Map<number, Set<string>>();
  for (const token of file.classTokens) {
    const value = normalize ? normalize(token.value) : token.value;
    const set = map.get(token.elementStart);
    if (set) set.add(value);
    else map.set(token.elementStart, new Set([value]));
  }
  return map;
}
