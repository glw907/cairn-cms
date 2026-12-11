import { describe, expect, it } from 'vitest';
import { routeFileProblems } from '../../../scripts/checks/check-route-reexports.mjs';

describe('check-route-reexports', () => {
  it('fails on a server route file with logic', () => {
    const source = [
      "import { loadHealth } from '@glw907/cairn-cms/sveltekit';",
      "export const prerender = false;",
      'export const GET = async (event) => Response.json(await loadHealth(event));',
      'export const ssr = someFlag;',
    ].join('\n');
    expect(routeFileProblems('healthz/+server.ts', source)).toEqual([
      "healthz/+server.ts:1: holds more than re-exports and literal page options: import { loadHealth } from '@glw907/cairn-cms/sveltekit';",
      'healthz/+server.ts:3: holds more than re-exports and literal page options: export const GET = async (event) => Response.json(await loadHealth(event));',
      'healthz/+server.ts:4: holds more than re-exports and literal page options: export const ssr = someFlag;',
    ]);
  });

  it('passes a route file of re-exports and literal page options', () => {
    const source = [
      '// The preview route re-exports its stock loader.',
      "export { previewPageLoad as load } from '@glw907/cairn-cms/stock/preview';",
      "export * from '#lib/fixtures/theme-kit.js';",
      '',
      'export const prerender = false;',
      "export const trailingSlash = 'never';",
    ].join('\n');
    expect(routeFileProblems('preview/+page.server.ts', source)).toEqual([]);
  });
});
