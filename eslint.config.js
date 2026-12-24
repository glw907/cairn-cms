import jsdoc from 'eslint-plugin-jsdoc';
import tsdoc from 'eslint-plugin-tsdoc';
import tseslint from 'typescript-eslint';
import svelteParser from 'svelte-eslint-parser';

// Local house rule: ban the em dash in code comments. A comment is a keyboard, grep, and
// monospace medium, so the character (which TSDoc does not address) does not belong there.
const houseComments = {
  rules: {
    'no-em-dash-in-comments': {
      meta: { type: 'problem', docs: { description: 'Disallow the em dash in code comments.' } },
      create(context) {
        const source = context.sourceCode ?? context.getSourceCode();
        return {
          Program() {
            for (const comment of source.getAllComments()) {
              if (comment.value.includes('—')) {
                context.report({
                  loc: comment.loc,
                  message: 'No em dash in comments. Use a period, a comma, or parentheses.',
                });
              }
            }
          },
        };
      },
    },
  },
};

// The comment gate covers src/lib, the dev-package source (packages/cairn-cms-dev/src), and the
// showcase's own .ts and e2e sources, so the TSDoc and em-dash rules reach all three.
// check:comments lints src/lib and the showcase; check:dev-package lints the dev-package paths
// against this same config.
const COMMENT_GLOBS = [
  'src/lib/**/*.ts',
  'packages/cairn-cms-dev/src/**/*.ts',
  'examples/showcase/src/**/*.ts',
  'examples/showcase/e2e/**/*.ts',
];

// The build scripts the comment gate names one by one. Each is plain JavaScript with JSDoc, so the
// TypeScript ruleset the globs above use (it forbids `{type}` tags) does not fit; the flavor
// config accepts them. A new script joins this list by name, never by a `scripts/**` glob, which
// would sweep in every older script that was never written to this standard.
const SCRIPT_FILES = [
  'scripts/checks/close-prebuilt.mjs',
  'scripts/checks/fast-lane.mjs',
  'scripts/checks/gate-tier.mjs',
  'scripts/checks/lint.mjs',
  'scripts/checks/registry.mjs',
  'scripts/checks/run.mjs',
  'scripts/checks/shared.mjs',
  'scripts/ci/retries-notice.mjs',
  'scripts/ci/vitest-retry-reporter.mjs',
];

/**
 * Every path `npm run lint` and `check:comments` lint, through `scripts/checks/lint.mjs`. The
 * script list above is the only place a linted script is named.
 */
export const LINT_TARGETS = ['src/lib', 'examples/showcase/src', 'examples/showcase/e2e', ...SCRIPT_FILES];

// Only src/lib/cli/ may import the command's own modules, the network, a child process, or the
// keyring. Every other engine file ships to a Worker or a site's server, where those imports either
// fail to bundle or widen what the package can do. The selector covers a dynamic import(), which
// no-restricted-imports does not read.
const CHILD_PROCESS = ['node:child_process', 'child_process'];
const CLI_ONLY = ['node:http', 'http', ...CHILD_PROCESS, '@napi-rs/keyring'];
const CLI_ONLY_MESSAGE = 'Only src/lib/cli/ may import this.';
// \x2f is a slash, which an esquery regex cannot hold literally.
const CLI_PATH = '(^|\\x2f)cli\\x2f';

// Inside the command, only child.ts may start a process. It keeps the deploy tokens out of every
// child's environment, and a second spawn site would hand them on.
const CHILD_MODULE = 'src/lib/cli/site/child.ts';
const CHILD_PROCESS_MESSAGE = `Only ${CHILD_MODULE} may import this. Start a program with runChild or runNpm.`;

/** A `no-restricted-syntax` entry that refuses a dynamic import() of any of `names`. */
const restrictedImportCall = (names, message) => ({
  selector: `ImportExpression > Literal[value=/^(${names.join('|').replace(/[/@:]/g, (c) => `\\x${c.charCodeAt(0).toString(16)}`)})$/]`,
  message,
});

export default [
  { files: COMMENT_GLOBS, ...jsdoc.configs['flat/recommended-typescript-error'] },
  {
    files: COMMENT_GLOBS,
    languageOptions: { parser: tseslint.parser },
    plugins: { jsdoc, tsdoc, house: houseComments },
    rules: {
      // The em dash is out of code comments (keyboard, grep, and monospace hygiene).
      'house/no-em-dash-in-comments': 'error',
      // The contract, never the type. The signature already carries the types.
      'jsdoc/no-types': 'error',
      // `typed: true` would reject `@public`, one of the three stability-tier tags check:tiers reads;
      // `@scaffold` is the custom third, defined here and in tsdoc.json.
      'jsdoc/check-tag-names': ['error', { definedTags: ['scaffold'] }],
      // check:snippets typechecks docs and skill references, never a doc comment, so a code sample
      // lives on a page the gate proves rather than in an unchecked `@example`.
      'jsdoc/no-restricted-syntax': [
        'error',
        {
          contexts: [
            {
              comment: 'JsdocBlock:has(JsdocTag[tag=example])',
              message: 'No @example in a doc comment. Put the sample on a page check:snippets typechecks.',
            },
          ],
        },
      ],
      'tsdoc/syntax': 'error',
      'jsdoc/check-param-names': 'error',
      // A doc on exports only, and at warn: check:comments carries the hard comment gate.
      'jsdoc/require-jsdoc': ['warn', { publicOnly: true }],
      // The deterministic half of the paraphrase gate.
      'jsdoc/informative-docs': 'warn',
      // These manufacture the type-restatement the standard forbids.
      'jsdoc/require-param': 'off',
      'jsdoc/require-returns': 'off',
      'jsdoc/require-param-description': 'off',
      'jsdoc/require-returns-description': 'off',
      // require-throws-type is a JSDoc rule that wants `@throws {Type}`, which TSDoc rejects as a
      // malformed inline tag (tsdoc/syntax). The charter mandates TSDoc, so @throws stays prose.
      'jsdoc/require-throws-type': 'off',
      // The same conflict as require-throws-type above, for a generator's yielded value: JSDoc's
      // require-yields wants an `@yields` tag, and TSDoc's own tag set does not define one. A
      // generator function describes what it yields in prose instead.
      'jsdoc/require-yields': 'off',
    },
  },
  { files: SCRIPT_FILES, ...jsdoc.configs['flat/recommended-typescript-flavor-error'] },
  {
    files: SCRIPT_FILES,
    plugins: { house: houseComments },
    rules: { 'house/no-em-dash-in-comments': 'error' },
  },
  // The showcase's .svelte files and the engine's own admin components get the same four
  // comment rules the .ts block carries, scoped to these two globs. svelte-eslint-parser hands
  // the <script> block to typescript-eslint's parser so the comment rules see TypeScript
  // comments; eslint-plugin-svelte's own rule sets (a11y, reactivity) are deliberately not
  // enabled here, since this block is a comment gate, not a component linter. The engine's
  // components carry the same TSDoc contract as its .ts sources, so they belong under the same
  // gate rather than relying on review alone to catch a malformed doc comment.
  {
    files: ['examples/showcase/src/**/*.svelte', 'src/lib/admin/**/*.svelte', 'src/lib/public/**/*.svelte'],
    languageOptions: {
      parser: svelteParser,
      parserOptions: { parser: tseslint.parser },
    },
    plugins: { jsdoc, tsdoc, house: houseComments },
    rules: {
      'house/no-em-dash-in-comments': 'error',
      'jsdoc/no-types': 'error',
      'tsdoc/syntax': 'error',
      'jsdoc/informative-docs': 'warn',
    },
  },
  // The command boundary: every engine file outside cli/ that the config parses.
  {
    files: ['src/lib/**/*.ts', 'src/lib/admin/**/*.svelte', 'src/lib/public/**/*.svelte'],
    ignores: ['src/lib/cli/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: CLI_ONLY.map((name) => ({ name, message: CLI_ONLY_MESSAGE })),
          patterns: [{ regex: CLI_PATH.replaceAll('\\x2f', '/'), message: CLI_ONLY_MESSAGE }],
        },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector: `ImportExpression > Literal[value=/${CLI_PATH}/]`,
          message: CLI_ONLY_MESSAGE,
        },
        restrictedImportCall(CLI_ONLY, CLI_ONLY_MESSAGE),
      ],
    },
  },
  // The one process door: the rest of cli/ takes the same two refusals for a child process alone.
  {
    files: ['src/lib/cli/**/*.ts'],
    ignores: [CHILD_MODULE],
    rules: {
      'no-restricted-imports': [
        'error',
        { paths: CHILD_PROCESS.map((name) => ({ name, message: CHILD_PROCESS_MESSAGE })) },
      ],
      'no-restricted-syntax': ['error', restrictedImportCall(CHILD_PROCESS, CHILD_PROCESS_MESSAGE)],
    },
  },
];
