// The `render` rule. It builds a site, so it runs on a theme the package holds: Waymark renders its
// home page with no failure. A page that answers the wrong status, or logs an error, fails it, which
// `renderFailures` decides from the shots a run takes. A theme outside the package is a stylesheet
// only, so the rule renders nothing for the options fixture and says so in a note.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { repoRoot } from '../repo-root.mjs';
import { checkTheme } from './check.mjs';
import { renderFailures } from './check-render.mjs';
import { themeDir } from './roots.mjs';

const FIXTURE = path.join(repoRoot(import.meta.url), 'scripts/theme/fixtures/options-theme');

test('waymark passes every rule, render included', { timeout: 600_000 }, async () => {
  const result = await checkTheme(themeDir('waymark'), { pages: ['/'], quick: true });
  assert.deepEqual(result.failures, []);
  assert.ok(result.rules.includes('render'));
});

test('a page that answers the wrong status or logs an error fails render, and a page that answers 404 by design does not', () => {
  const shot = (page, status, consoleErrors = []) => ({ page, mode: 'light', options: { accent: 'ember' }, status, consoleErrors });
  const failures = renderFailures(
    [shot('/', 200), shot('/directives', 500), shot('/about', 200, ['banner logged']), shot('/missing', 404), shot('/gone', 200)],
    new Set(['/missing', '/gone']),
  );
  assert.deepEqual(failures, [
    { file: '/directives', message: '/directives (light, {"accent":"ember"}) answered 500' },
    { file: '/about', message: '/about (light, {"accent":"ember"}) logged a console error: banner logged' },
    { file: '/gone', message: '/gone (light, {"accent":"ember"}) answered 200' },
  ]);
});

test('render builds nothing for a theme outside the package, and notes why', async () => {
  const result = await checkTheme(FIXTURE, { rules: ['render'] });
  assert.deepEqual(result.failures, []);
  assert.deepEqual(
    result.notes.map((note) => note.rule),
    ['render'],
  );
});
