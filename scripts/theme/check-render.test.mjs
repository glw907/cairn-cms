// The `render` rule on the options fixture with a one-page list. A page that fails to render, or
// logs an error, fails exactly this rule and no other. A laid-in theme's components no longer render,
// since every page route draws a packaged theme's views, so each broken case breaks the banner
// island the laid-in theme still registers, on the conformance page that holds banners.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { rmSync } from 'node:fs';
import path from 'node:path';
import { copyOptionsFixture } from './viewer/fixture.mjs';
import { checkTheme } from './check.mjs';
import { writeFileSync } from 'node:fs';

const scratch = [];
after(() => {
  for (const dir of scratch) rmSync(dir, { recursive: true, force: true });
});

/** A fresh copy of the options fixture. */
function copy() {
  const fixture = copyOptionsFixture();
  scratch.push(fixture.root);
  return fixture.dir;
}

/** The conformance page that holds banners, which the root layout mounts through the theme's island registry. */
const BANNER_PAGE = '/directives';

/** The banner island, as the laid-in theme registers it. */
const BANNER = 'directives/islands/Banner.svelte';

/** The ids of the rules a full run (every rule, the banner page) failed. */
async function failedRules(dir) {
  const result = await checkTheme(dir, { pages: [BANNER_PAGE], quick: true });
  return [...new Set(result.failures.map((failure) => failure.rule))];
}

test('the unbroken fixture passes every rule, render included', { timeout: 600_000 }, async () => {
  const result = await checkTheme(copy(), { pages: ['/'], quick: true });
  assert.deepEqual(result.failures, []);
  assert.ok(result.rules.includes('render'));
});

test('a component that throws when it mounts fails exactly render', { timeout: 600_000 }, async () => {
  const dir = copy();
  writeFileSync(path.join(dir, BANNER), '<script lang="ts">\n  throw new Error("banner exploded");\n</script>\n');
  assert.deepEqual(await failedRules(dir), ['render']);
});

test('a component that logs a console error on mount fails exactly render', { timeout: 600_000 }, async () => {
  const dir = copy();
  writeFileSync(
    path.join(dir, BANNER),
    '<script lang="ts">\n  import { onMount } from "svelte";\n  onMount(() => console.error("banner logged"));\n</script>\n<div></div>\n',
  );
  assert.deepEqual(await failedRules(dir), ['render']);
});
