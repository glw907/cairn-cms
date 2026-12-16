import { describe, expect, it } from 'vitest';
import { shellFor, shellPaths } from '../../lib/scaffold/shell.js';
import { siteFiles, type SiteFile } from '../../lib/scaffold/site-files.js';

const THEMES = ['waymark', 'pennant'] as const;

/** The generated files a made site holds, by path. */
const GENERATED_PATHS = [
  'src/app.html',
  'src/app.d.ts',
  'src/admin.css',
  'vite.config.ts',
  'tsconfig.json',
  '.gitignore',
  '.gitattributes',
  '.prettierrc',
  '.prettierignore',
  'cairn-audit.config.json',
  '.github/workflows/check.yml',
  '.github/workflows/deploy.yml',
];

/** The one file at a path, failing the test when there is none. */
function fileAt(files: SiteFile[], path: string): SiteFile {
  const file = files.find((entry) => entry.path === path);
  if (file === undefined) throw new Error(`siteFiles wrote no ${path}`);
  return file;
}

describe('siteFiles: every file cairn writes for a site, with its kind', () => {
  it('gives every generated path of research section 5 the kind generated', () => {
    for (const theme of THEMES) {
      const generated = siteFiles({ theme })
        .filter((file) => file.kind === 'generated')
        .map((file) => file.path);
      expect([...generated].sort()).toEqual([...GENERATED_PATHS].sort());
    }
  });

  it('returns every path of shellPaths as a shell', () => {
    for (const theme of THEMES) {
      const files = siteFiles({ theme });
      const shells = files.filter((file) => file.kind === 'shell');
      expect(shells.map((file) => file.path)).toEqual(shellPaths({ theme }));
      for (const shell of shells) expect(shell.text).toBe(shellFor(shell.path, { theme }));
    }
  });

  it('returns each path once', () => {
    for (const theme of THEMES) {
      const paths = siteFiles({ theme }).map((file) => file.path);
      expect(new Set(paths).size).toBe(paths.length);
    }
  });
});

describe("siteFiles: the generated files' texts", () => {
  it('generates check.yml running npm run test:unit', () => {
    const check = fileAt(siteFiles({ theme: 'waymark' }), '.github/workflows/check.yml').text;
    expect(check).toMatch(/^ {6}- run: npm run test:unit$/m);
    expect(check).toMatch(/^on:\n {2}pull_request:\n/m);
    expect(check).not.toMatch(/^ {2}push:/m);
  });

  it('generates the same app.html for every theme', () => {
    const [first, ...rest] = THEMES.map((theme) => fileAt(siteFiles({ theme }), 'src/app.html').text);
    expect(first).toContain('%sveltekit.head%');
    expect(first).toContain('%sveltekit.body%');
    for (const text of rest) expect(text).toBe(first);
  });

  it('generates vite.config.ts with Kit dedupe and no fs.allow', () => {
    const vite = fileAt(siteFiles({ theme: 'waymark' }), 'vite.config.ts').text;
    expect(vite).toContain("resolve: { dedupe: ['@sveltejs/kit'] },");
    expect(vite).not.toMatch(/\bfs\s*:/);
    expect(vite).not.toContain('allow');
    expect(vite).not.toContain('cairn-template:');
  });
});
