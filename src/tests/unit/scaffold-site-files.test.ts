import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { parse as parseYaml } from 'yaml';
import { shellFor, shellPaths } from '../../lib/scaffold/shell.js';
import { siteFiles, type SiteFile } from '../../lib/scaffold/site-files.js';
import type { CloudflareResources } from '../../lib/scaffold/cloudflare.js';
import type { SiteRecord } from '../../lib/site/record.js';

const THEMES = ['waymark', 'pennant', 'survey'] as const;

/** A whole site record for a theme and a kind, the shape the setup command writes. */
function recordFor(theme: string, kind = 'blog'): SiteRecord {
  return {
    kind,
    features: [],
    theme,
    themeOptions: {},
    scaffold: { engine: '0.99.0-rc.4' },
    deploy: {
      publicOrigin: 'https://made.test',
      emailFrom: 'cms@made.test',
      github: { owner: 'o', repo: 'made-site', branch: 'main', appId: '1', installationId: '2' },
    },
  };
}

const resources: CloudflareResources = {
  workerName: 'made-site',
  authDatabase: { name: 'made-site-auth', id: '11111111-2222-3333-4444-555555555555' },
  mediaBucket: 'made-site-media',
};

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
      const generated = siteFiles(recordFor(theme))
        .filter((file) => file.kind === 'generated')
        .map((file) => file.path);
      expect([...generated].sort()).toEqual([...GENERATED_PATHS].sort());
    }
  });

  it('returns every path of shellPaths as a shell', () => {
    for (const theme of THEMES) {
      const files = siteFiles(recordFor(theme));
      const shells = files.filter((file) => file.kind === 'shell');
      expect(shells.map((file) => file.path)).toEqual(shellPaths({ theme }));
      for (const shell of shells) expect(shell.text).toBe(shellFor(shell.path, { theme }));
    }
  });

  it('gives siteFiles a hook shell that names only stock/hooks', () => {
    for (const theme of THEMES) {
      const hook = fileAt(siteFiles(recordFor(theme)), 'src/hooks.server.ts');
      expect(hook.kind).toBe('shell');
      expect(textOf(hook)).toBe("export { handle } from '@glw907/cairn-cms/stock/hooks';\n");
    }
  });

  it('gives siteFiles the admin error shell over CairnAdminError', () => {
    for (const theme of THEMES) {
      const page = fileAt(siteFiles(recordFor(theme)), 'src/routes/admin/+error.svelte');
      expect(page.kind).toBe('shell');
      expect(textOf(page)).toContain("import { CairnAdminError } from '@glw907/cairn-cms/admin';");
      expect(textOf(page)).toMatch(/^<CairnAdminError \/>$/m);
    }
  });

  it('gives siteFiles the five admin route files as shells over the stock admin', () => {
    const files = siteFiles(recordFor('waymark'));
    const server = (path: string) => textOf(fileAt(files, path));
    expect(server('src/routes/admin/+layout.server.ts')).toBe(
      "export { shellLoad as load } from '@glw907/cairn-cms/stock/admin';\n\nexport const prerender = false;\n",
    );
    expect(server('src/routes/admin/[...path]/+page.server.ts')).toBe(
      "export { adminLoad as load, adminActions as actions } from '@glw907/cairn-cms/stock/admin';\n\nexport const prerender = false;\n",
    );
    for (const path of [
      'src/routes/admin/+layout.svelte',
      'src/routes/admin/+error.svelte',
      'src/routes/admin/[...path]/+page.svelte',
    ]) {
      expect(fileAt(files, path).kind, path).toBe('shell');
    }
  });

  it('returns each path once', () => {
    for (const theme of THEMES) {
      const paths = siteFiles(recordFor(theme)).map((file) => file.path);
      expect(new Set(paths).size).toBe(paths.length);
    }
  });
});

describe("siteFiles: the generated files' texts", () => {
  it('generates check.yml running npm run test:unit', () => {
    const check = fileAt(siteFiles(recordFor('waymark')), '.github/workflows/check.yml').text;
    expect(check).toMatch(/^ {6}- run: npm run test:unit$/m);
    expect(check).toMatch(/^on:\n {2}pull_request:\n/m);
    expect(check).not.toMatch(/^ {2}push:/m);
  });

  it('each generated workflow installs from the lockfile with scripts off', () => {
    const files = siteFiles(recordFor('waymark'));
    const workflows = GENERATED_PATHS.filter((path) => path.startsWith('.github/workflows/'));
    expect(workflows).toHaveLength(2);
    for (const path of workflows) {
      const { jobs } = parseYaml(textOf(fileAt(files, path))) as {
        jobs: Record<string, { steps: Array<{ run?: string }> }>;
      };
      const runs = Object.values(jobs).flatMap((job) => job.steps.flatMap((step) => step.run ?? []));
      const installs = runs.filter((run) => /\bnpm (ci|i|install)\b/.test(run));
      expect(installs, path).toEqual(['npm ci --ignore-scripts']);
    }
  });

  it('generates the same app.html for every theme', () => {
    const [first, ...rest] = THEMES.map((theme) => fileAt(siteFiles(recordFor(theme)), 'src/app.html').text);
    expect(first).toContain('%sveltekit.head%');
    expect(first).toContain('%sveltekit.body%');
    for (const text of rest) expect(text).toBe(first);
  });

  it('generates vite.config.ts with Kit dedupe and no fs.allow', () => {
    const vite = fileAt(siteFiles(recordFor('waymark')), 'vite.config.ts').text;
    expect(vite).toContain("resolve: { dedupe: ['@sveltejs/kit'] },");
    expect(vite).not.toMatch(/\bfs\s*:/);
    expect(vite).not.toContain('allow');
  });
});

/** The text of an owner's file written from a string, failing the test when it is a copied one. */
function textOf(file: SiteFile): string {
  if (file.text === undefined) throw new Error(`${file.path} is copied from ${file.source}, not written`);
  return file.text;
}

/** The `cloudflare.config.ts` text of a site made with the test's resources. */
function cloudflareText(): string {
  return textOf(fileAt(siteFiles(recordFor('waymark'), { resources }), 'cloudflare.config.ts'));
}

describe("siteFiles: the owner's files, written once", () => {
  it('writes a first site.config.yaml with no tag vocabulary', () => {
    const file = fileAt(siteFiles(recordFor('waymark')), 'src/site/site.config.yaml');
    expect(file.kind).toBe('owner');
    const config = parseYaml(textOf(file)) as Record<string, unknown>;
    expect(config.siteName).toBe('made-site');
    expect(config).not.toHaveProperty('vocabulary');
    expect(textOf(file)).not.toMatch(/^vocabulary:/m);
  });

  it('writes no showcase fixture token', () => {
    const forbidden = ['probe-craft', 'error-fixture', 'styleguide', 'showcase'];
    const files = siteFiles(recordFor('waymark'), { resources });
    const owner = files.filter((file) => file.kind === 'owner').map((file) => file.path);
    expect(owner).toEqual(expect.arrayContaining(['src/site/cairn.config.ts', 'src/site/site.config.yaml', 'cloudflare.config.ts']));
    const hits: string[] = [];
    for (const file of files) {
      for (const token of forbidden) {
        if (file.text?.includes(token)) hits.push(`${file.path}: ${token}`);
      }
    }
    expect(hits).toEqual([]);
  });

  it('writes AUTH_DB as the only D1 binding', () => {
    const config = fileAt(siteFiles(recordFor('waymark'), { resources }), 'cloudflare.config.ts');
    expect(config.kind).toBe('owner');
    expect([...textOf(config).matchAll(/^\s*(\w+): bindings\.d1\(/gm)].map((match) => match[1])).toEqual(['AUTH_DB']);
    expect(siteFiles(recordFor('waymark')).some((file) => file.path === 'cloudflare.config.ts')).toBe(false);
  });

  it('writes a migrate script for the local database and migrate:remote for the deploy', () => {
    const files = siteFiles(recordFor('waymark'), { resources });
    const { scripts } = JSON.parse(textOf(fileAt(files, 'package.json'))) as { scripts: Record<string, string> };
    const apply = `cf d1 migrations apply ${resources.authDatabase.id}`;
    const dir = '--dir node_modules/@glw907/cairn-cms/migrations';
    expect(scripts.migrate).toBe(`${apply} --local ${dir}`);
    expect(scripts['migrate:remote']).toBe(`${apply} ${dir}`);
    const deploy = textOf(fileAt(files, '.github/workflows/deploy.yml'));
    expect(deploy).toContain('      - run: npm run migrate:remote\n');
    expect(deploy).not.toMatch(/run: npm run migrate\n/);
  });

  it('ignores every file a local Worker secret can live in', () => {
    const ignored = textOf(fileAt(siteFiles(recordFor('waymark')), '.gitignore')).split('\n');
    expect(ignored).toEqual(expect.arrayContaining(['.dev.vars', '.dev.vars.*', '.env', '.env.*', '!.env.example']));
  });

  it('writes neither the sign-up screen nor its migrations', () => {
    const paths = siteFiles(recordFor('waymark'), { resources }).map((file) => file.path);
    expect(paths.filter((path) => /signups|migrations/.test(path))).toEqual([]);
    const config = cloudflareText();
    expect(config).not.toContain('APP_DB');
    expect(config).not.toContain('migrations-app');
  });

  it('declares its secrets in cloudflare.config.ts, the one Worker config it writes', () => {
    // cloudflare.config.ts is the site's whole Worker config: no JSONC or TOML config, no root type
    // declarations generated from one, and no secrets example file beside it.
    const paths = siteFiles(recordFor('waymark'), { resources }).map((file) => file.path);
    expect(paths.filter((path) => /\.(jsonc|toml)$|^[^/]+\.d\.ts$|(^|\/)\.dev\.vars/.test(path))).toEqual([]);
    expect(paths.filter((path) => /^[^/]+\.json$/.test(path)).sort()).toEqual(
      ['.mcp.json', 'cairn-audit.config.json', 'cairn-site.json', 'package.json', 'tsconfig.json'],
    );
    expect(cloudflareText()).toContain('GITHUB_APP_PRIVATE_KEY_B64: bindings.secret()');
  });

  it('declares the vendor marketplaces, their plugins, and the Svelte server', () => {
    const files = siteFiles(recordFor('waymark'));
    const settings = JSON.parse(textOf(fileAt(files, '.claude/settings.json'))) as {
      extraKnownMarketplaces: Record<string, { source: { repo: string } }>;
      enabledPlugins: Record<string, boolean>;
    };
    const sources = Object.fromEntries(
      Object.entries(settings.extraKnownMarketplaces).map(([name, entry]) => [name, entry.source.repo]),
    );
    expect(sources).toEqual({ svelte: 'sveltejs/ai-tools', cloudflare: 'cloudflare/skills', daisyui: 'saadeghi/daisyui' });
    expect(Object.keys(settings.enabledPlugins).sort()).toEqual(['cloudflare@cloudflare', 'daisyui@daisyui', 'svelte@svelte']);
    const mcp = JSON.parse(textOf(fileAt(files, '.mcp.json'))) as { mcpServers: Record<string, unknown> };
    expect(Object.keys(mcp.mcpServers)).toEqual(['svelte']);
  });

  it("writes the record as cairn-site.json and pins the engine to the record's version", () => {
    const record = recordFor('pennant');
    const files = siteFiles(record);
    expect(JSON.parse(textOf(fileAt(files, 'cairn-site.json')))).toEqual(record);
    const pkg = JSON.parse(textOf(fileAt(files, 'package.json'))) as {
      dependencies: Record<string, string>;
      devDependencies: Record<string, string>;
      imports: Record<string, string>;
    };
    expect(pkg.dependencies['@glw907/cairn-cms']).toBe('0.99.0-rc.4');
    expect(pkg.devDependencies['@glw907/cairn-cms-dev']).toBe('0.99.0-rc.4');
    expect(Object.keys(pkg.imports).sort()).toEqual(['#lib/*', '#site/*', '#theme/*']);
  });

  it('gives every file outside the shells and generated texts the kind owner', () => {
    const files = siteFiles(recordFor('waymark'), { resources });
    const owner = files.filter((file) => file.kind === 'owner').map((file) => file.path);
    expect([...owner].sort()).toEqual(
      [
        '.claude/settings.json',
        '.mcp.json',
        'README.md',
        'cairn-site.json',
        'package.json',
        'src/site/cairn.config.ts',
        'src/site/overrides.css',
        'src/site/record.test.ts',
        'src/site/site-config.ts',
        'src/site/site.config.yaml',
        'src/site/theme-options.css',
        'vitest.config.ts',
        'cloudflare.config.ts',
      ].sort(),
    );
  });
});

describe("siteFiles: a kind's starter set", () => {
  /** Every file of the organization set, as the package paths the setup command hands in. */
  const ORGANIZATION = execFileSync('git', ['ls-files', 'sets/organization'], { encoding: 'utf8' })
    .split('\n')
    .filter(Boolean);

  it('lays sets/organization as owner files at the site root', () => {
    expect(ORGANIZATION.length).toBeGreaterThan(1);
    const files = siteFiles(recordFor('pennant', 'organization'), { set: ORGANIZATION });
    for (const source of ORGANIZATION) {
      if (source === 'sets/organization/cairn-set.json') continue;
      const file = fileAt(files, source.slice('sets/organization/'.length));
      expect(file).toEqual({ path: source.slice('sets/organization/'.length), kind: 'owner', source });
    }
    expect(files.some((file) => file.path === 'cairn-set.json')).toBe(false);
    const paths = files.map((file) => file.path);
    expect(new Set(paths).size).toBe(paths.length);
  });

  it("refuses a set file outside the record's kind", () => {
    expect(() => siteFiles(recordFor('pennant', 'blog'), { set: ORGANIZATION })).toThrow(/^cairn: /);
  });

  it('refuses a set file over a shell or a generated file', () => {
    const set = ['sets/organization/src/app.html'];
    expect(() => siteFiles(recordFor('pennant', 'organization'), { set })).toThrow(/^cairn: /);
  });
});

describe('siteFiles: a site that took views and parts over', () => {
  it('siteFiles writes its shells with the names taken over', () => {
    const takenOver = ['Home', 'EntryRow'];
    for (const theme of THEMES) {
      const record = recordFor(theme);
      const files = siteFiles(record, { takenOver });
      const shells = files.filter((file) => file.kind === 'shell');
      expect(shells.map((file) => file.path)).toEqual(shellPaths(record));
      for (const file of shells) {
        expect(file.text, `${theme} ${file.path}`).toBe(shellFor(file.path, record, { takenOver }));
      }
      expect(shells.find((file) => file.path === 'src/routes/(site)/+page.svelte')?.text).toContain(
        "import Home from '#theme/Home.svelte';",
      );
      const plain = siteFiles(record);
      expect(files.filter((file) => file.kind !== 'shell')).toEqual(plain.filter((file) => file.kind !== 'shell'));
      expect(files.some((file) => file.path === 'src/theme/Home.svelte')).toBe(false);
    }
  });
});
