// Shared fixtures for the tests that call the cairnManifest plugin's hooks directly: an adapter with
// no site facts, and a fake Rollup plugin context.

/** A config module whose adapter declares no media, roles, or AI posture. */
export const ADAPTER_NO_FACTS = `import { defineAdapter, fields, parseSiteConfig } from '@glw907/cairn-cms';
export const cairn = defineAdapter({
  rendering: { render: ({ body }) => Promise.resolve(body) },
  email: { from: 'cms@test.example' },
  content: {
    posts: { dir: 'src/content/posts', fields: { title: fields.text({ label: 'Title', required: true }) } },
    pages: { dir: 'src/content/pages', fields: { title: fields.text({ label: 'Title', required: true }) } },
  },
});
export const siteConfig = parseSiteConfig('siteName: Test\\n');
`;

/** A fake Rollup plugin context returned by {@link fakeContext}. */
export interface FakeContext {
  warn: (m: unknown) => void;
  error: (m: unknown) => never;
  addWatchFile: (file: string) => void;
  warnings: string[];
  watched: string[];
}

/** A fake Rollup plugin context: warnings and watched files recorded, an error thrown as Rollup's own `never` does. */
export function fakeContext(): FakeContext {
  const warnings: string[] = [];
  const watched: string[] = [];
  // Rollup hands warn and error either a string or an object carrying the text on `message`.
  const text = (m: unknown): string => (typeof m === 'string' ? m : String((m as { message?: string }).message ?? m));
  return {
    warnings,
    watched,
    warn: (m) => {
      warnings.push(text(m));
    },
    error: (m) => {
      throw new Error(text(m));
    },
    addWatchFile: (file) => {
      watched.push(file);
    },
  };
}
