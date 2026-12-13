// Bake the Waymark template (examples/showcase, via the repo-root emitter) into a directory
// so a scaffold starts from a ready tree rather than a `file:`
// reference into the monorepo. Resolving the engine and dev-backend dependency specs from the
// repo's package.json versions keeps the baked template honest: it fails loud rather than
// emit a dependency spec no registry can install, an unpublished 0.0.0 most of all.
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { emitTemplate, STARTER_OVERLAY_DIR } from './emit-template.mjs';
import { stripLayIn } from './strip-lay-in.mjs';
import { repoRoot } from '../repo-root.mjs';

export { stripLayIn };

const ROOT = repoRoot(import.meta.url);

// The showcase carries a test-harness (Playwright) and a design-lab tool that a scaffolded site
// never needs; the emitted package.json still lists their scripts and devDependencies because
// the path-exclusion manifest can only drop files, never lines inside a kept package.json. These
// are the exact names the bake removes; keeping them in one place lets the rot gate assert against
// the same list it enforces.
export const PRUNED_SCRIPTS = ['pretest:e2e', 'test:e2e', 'design:probe'];
export const PRUNED_DEV_DEPENDENCIES = ['@playwright/test', '@axe-core/playwright'];

const SITE_README = `# Your cairn site

This site runs on [cairn-cms](https://github.com/glw907/cairn-cms), a markdown CMS for
SvelteKit and Cloudflare.

## Run it locally

Install the dependencies:

\`\`\`
npm install
\`\`\`

Start the dev server:

\`\`\`
npm run dev
\`\`\`

This runs a local admin stand-in. Open the printed URL and visit \`/admin\`. The stand-in signs you
in without an email loop, and nothing you write there touches GitHub or sends real email.

## Make it yours

Work down this list once:

- Set \`siteName\` and \`description\` in \`src/site/site.config.yaml\`. The home page intro reads \`description\`.
- Set \`deploy.publicOrigin\` in \`cairn-site.json\` to the address your site will live at.
- Replace the sample posts in \`src/content/posts\` and the pages in \`src/content/pages\` with your own.
- Edit the menus and tags in \`src/site/site.config.yaml\`.
- Run \`npx cairn-manifest\` after adding, removing, or renaming a content file.

The full list is in \`.claude/skills/cairn-extending-a-site/references/make-it-yours.md\`.

## Build it

\`\`\`
npm run build
\`\`\`

This produces the deployable Worker output.
`;

// scripts/ is excluded from the showcase-to-template copy (.cairn-template.json), so this shim is
// not copied, it is written by the bake itself, the same way SITE_README is. CAIRN_DEV_BACKEND=1
// is deliberately a runtime variable, not a build define: no production build can fold the dev
// backend into a deployed Worker, so plain `npm run dev` needs this shim to set it on any platform
// without the reader setting it by hand. The shim also keeps the admin stylesheet compiled in
// watch mode, since a scaffolded site has no build step running alongside `vite dev`.
const DEV_SHIM = `// scripts/dev.mjs: start the dev server with the local admin's backend enabled.
// CAIRN_DEV_BACKEND=1 is the runtime half of the dev-backend gate. It is deliberately a
// runtime variable, not a build define, so no production build can fold the dev backend
// into a deployed Worker; this shim exists so plain \`npm run dev\` works on any platform
// without setting the variable by hand. It also runs the admin stylesheet compile in watch
// mode beside the dev server, so an edit under src/routes/admin recompiles .cairn/admin.css
// without a manual rebuild.
import { spawn } from 'node:child_process';
import { platform } from 'node:os';

const windows = platform() === 'win32';
const npx = windows ? 'npx.cmd' : 'npx';
const tailwind = spawn(
  npx,
  ['--no-install', '@tailwindcss/cli', '-i', 'src/admin.css', '-o', '.cairn/admin.css', '--watch'],
  {
    stdio: 'inherit',
    shell: windows,
  },
);
tailwind.on('error', (cause) => {
  console.error(\`could not start the admin stylesheet watch compile: \${cause.message}\`);
});

const child = spawn(npx, ['--no-install', 'vite', 'dev', ...process.argv.slice(2)], {
  stdio: 'inherit',
  shell: windows,
  env: { ...process.env, CAIRN_DEV_BACKEND: '1' },
});
child.on('error', (cause) => {
  console.error(\`could not start the dev server: \${cause.message}\`);
  console.error('Next step: run "npm install" in this directory, then "npm run dev" again.');
  tailwind.kill();
  process.exit(1);
});
child.on('exit', (code) => {
  tailwind.kill();
  process.exit(code ?? 1);
});
`;

const SHOWCASE_DEV_SCRIPT = 'vite dev';

/**
 * Rewrite an emitted package.json's `scripts.dev` in place to run the baked dev shim instead of
 * plain `vite dev`. Throws naming the showcase's actual dev script when it is not the exact
 * string expected, so a future showcase change to that script surfaces here rather than silently
 * clobbering an unrelated command.
 * @param {{ scripts?: Record<string, string> }} pkg the parsed, emitted package.json
 * @returns {void}
 */
export function rewriteDevScript(pkg) {
  const current = pkg.scripts?.dev;
  if (current !== SHOWCASE_DEV_SCRIPT) {
    throw new Error(
      `bake: expected the showcase dev script to be "${SHOWCASE_DEV_SCRIPT}", found "${current}"`,
    );
  }
  pkg.scripts.dev = 'node scripts/dev.mjs';
}

/**
 * Remove the showcase-only scripts and devDependencies from an emitted package.json object,
 * mutating it in place. Throws naming any expected key that is already missing, so a future
 * rename or removal in the showcase's package.json surfaces here instead of silently
 * leaving stale references (or none at all) in the pruned output.
 * @param {{ scripts?: Record<string, string>, devDependencies?: Record<string, string> }} pkg
 *  the parsed, emitted package.json
 * @returns {void}
 */
export function pruneShowcaseOnlyPackageFields(pkg) {
  for (const script of PRUNED_SCRIPTS) {
    if (!pkg.scripts || !(script in pkg.scripts)) {
      throw new Error(`bake: expected showcase script "${script}" to prune, but it is missing`);
    }
    delete pkg.scripts[script];
  }
  for (const dep of PRUNED_DEV_DEPENDENCIES) {
    if (!pkg.devDependencies || !(dep in pkg.devDependencies)) {
      throw new Error(`bake: expected showcase devDependency "${dep}" to prune, but it is missing`);
    }
    delete pkg.devDependencies[dep];
  }
}

// The scaffolded site's root CLAUDE.md: the import line every cairn-guidance-installed site
// carries, plus a short section a developer's project guidance goes in. install.ts never
// touches this file (it only writes under .claude/), so this is the one place the bake writes it.
const TEMPLATE_CLAUDE_MD = `@.claude/cairn/CLAUDE.md

# Your site

Add your project-specific guidance here; \`cairn-guidance install\` only ever refreshes the imported fragment above, never this file.

## Where things live

Imports use the aliases in \`package.json\`: \`#site/*\`, \`#theme/*\`, \`#chassis/*\`, and \`#lib/*\`, not \`$lib\`.

- \`cairn-site.json\`: the site record, the facts the setup tool wrote once. Edit it by hand when they change.
- \`src/site\`: the site's files (\`site.config.yaml\`, \`cairn.config.ts\`, \`theme-options.css\`, \`overrides.css\`). Edit these.
- \`src/theme\`: small files that import the theme \`cairn-site.json\` names from the package, its look (\`theme.css\`) included. Don't edit them.
- \`src/chassis\`: the public reading layer (tokens, prose styles, content readers, feeds). Change it last.
- \`src/routes\`: the public pages and the mounted \`/admin\`.
- \`src/content\`: your markdown, one folder per content type.

## Commands

- \`npm run check\`: type-check the site.
- \`npm run build\`: build the deployable Worker.
- \`npm run check:cairn\`: check the site against cairn's conventions.
- \`npx cairn-manifest\`: rebuild the content manifest after adding, removing, or renaming a content file.
`;

/**
 * Read the guidance source straight from the monorepo's `skills/` and `claude/` trees at
 * the repo root, never through the installed-package resolution install.ts's readers use at
 * runtime: the bake carries no dependency on @glw907/cairn-cms, so nothing here can resolve
 * "installed". The version stamped is parsed out of the resolved engine spec (the caret
 * stripped), not the repo's package.json version, since an overridden engineSpec should
 * stamp what the template will actually depend on.
 * @param {string} engineSpec the resolved engine dependency spec, `^x.y.z`
 * @returns {Promise<import('../../src/lib/guidance/install.js').GuidanceSource>} the guidance
 *  source, ready for installGuidance
 */
async function readMonorepoGuidanceSource(engineSpec) {
  const { walkPackagedTree } = await loadGuidanceInstall();
  const skillsRoot = path.join(ROOT, 'skills');
  const skills = {};
  const refused = [];
  for (const entry of await readdir(skillsRoot, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const walked = await walkPackagedTree(path.join(skillsRoot, entry.name));
    skills[entry.name] = walked.files;
    refused.push(...walked.refused.map((rel) => `skills/${entry.name}/${rel}`));
  }
  const agentsWalk = await walkPackagedTree(path.join(ROOT, 'claude', 'agents'));
  refused.push(...agentsWalk.refused.map((rel) => `claude/agents/${rel}`));
  // The source here is the monorepo itself, so an entry the walk refuses is a repo bug (a stray
  // symlink or device node under a tree meant to be plain markdown), not a hostile package.
  if (refused.length > 0) {
    throw new Error(`bake: refused non-regular guidance entries: ${refused.join(', ')}`);
  }
  const fragment = await readFile(path.join(ROOT, 'claude', 'CLAUDE.md'), 'utf8');
  const version = engineSpec.replace(/^[\^~>=<\s]+/, '');
  return { skills, agents: agentsWalk.files, fragment, version, snippets: {}, refused };
}

/**
 * Load the compiled guidance install module, thrown with a clear instruction when `npm run
 * package` has not run yet, so a missing `dist/` fails loud rather than with a bare
 * ERR_MODULE_NOT_FOUND.
 * @returns {Promise<typeof import('../../src/lib/guidance/install.js')>} the compiled module
 */
async function loadGuidanceInstall() {
  try {
    return await import('../../dist/guidance/install.js');
  } catch (cause) {
    throw new Error('bake: dist/guidance/install.js is missing. Run "npm run package" first.', { cause });
  }
}

/**
 * Write the guidance tree, the version stamp, and the manifest into the emitted template under
 * `.claude/`, then write the template's root `CLAUDE.md` importing the fragment.
 * @param {string} emitted the emitted template's root
 * @param {string} engineSpec the resolved engine dependency spec, used to stamp VERSION
 * @returns {Promise<void>}
 */
async function writeGuidance(emitted, engineSpec) {
  const { installGuidance } = await loadGuidanceInstall();
  const source = await readMonorepoGuidanceSource(engineSpec);
  await installGuidance(emitted, source);
  await writeFile(path.join(emitted, 'CLAUDE.md'), TEMPLATE_CLAUDE_MD);
}

const ENGINE_PACKAGE_JSON = path.join(ROOT, 'package.json');
const DEV_PACKAGE_JSON = path.join(ROOT, 'packages', 'cairn-cms-dev', 'package.json');

/**
 * Resolve a dependency spec from a package's version, so the baked template tracks what the
 * monorepo currently holds rather than a number written down a second time here.
 * @param {string} packageJsonPath absolute path to the package.json to read
 * @returns {Promise<string>} a caret spec, `^<version>`
 */
async function caretSpecFrom(packageJsonPath) {
  const pkg = JSON.parse(await readFile(packageJsonPath, 'utf8'));
  return `^${pkg.version}`;
}

/**
 * Validate a resolved-or-supplied dependency spec is something a registry install can actually
 * use. A `file:` path never survives packing (it points at the monorepo layout), and a spec
 * built from a `0.0.0` version names a package nothing has published yet.
 * @param {string} packageName the dependency's name, named in a thrown message
 * @param {string} spec the spec to check
 * @returns {void}
 */
export function assertInstallableSpec(packageName, spec) {
  if (spec.startsWith('file:')) {
    throw new Error(
      `bake: ${packageName} resolves to ${spec}, a workspace-relative path no registry can install. ` +
        `Pass an explicit spec for ${packageName} before baking the template.`,
    );
  }
  // Compare the parsed version, never the spec as a substring: `^10.0.0` and `^20.0.0` both
  // contain the literal "0.0.0" and would fail a substring test even though both are perfectly
  // installable.
  const version = spec.replace(/^[\^~>=<\s]+/, '');
  if (/^0\.0\.0(?:$|[-+])/.test(version)) {
    throw new Error(
      `bake: ${packageName} resolves to ${spec}, which no registry can install. ` +
        `Publish the dev backend (or pass devSpec) before baking the template.`,
    );
  }
}

/**
 * Bake the Waymark template into `to`. `engineSpec` and `devSpec`
 * default to caret specs built from the repo's package versions; either can be overridden,
 * for example by CI once the dev backend is published. Every resolved-or-supplied spec is
 * validated before the emit runs, so an unpublished dependency fails the bake rather than ship
 * a template a consumer cannot install.
 * @param {{ to: string, engineSpec?: string, devSpec?: string }} opts `to` is the emit target;
 *  `engineSpec`/`devSpec` override the resolved defaults
 * @returns {Promise<string>} the emitted tree's root (`opts.to`)
 */
// WATCH: npm's packlist drops every file named `.gitignore`. Anything that packs this output
// again must rename it and prove the `.dev.vars` and `.wrangler` rules survive, or a site ships
// without the rule that keeps its private key out of git.
export async function bake({ to, engineSpec, devSpec }) {
  if (!to) throw new Error('bake: "to" is required');
  const resolvedEngineSpec = engineSpec ?? (await caretSpecFrom(ENGINE_PACKAGE_JSON));
  const resolvedDevSpec = devSpec ?? (await caretSpecFrom(DEV_PACKAGE_JSON));
  assertInstallableSpec('@glw907/cairn-cms', resolvedEngineSpec);
  assertInstallableSpec('@glw907/cairn-cms-dev', resolvedDevSpec);
  const emitted = await emitTemplate({
    from: path.join(ROOT, 'examples', 'showcase'),
    to,
    engineSpec: resolvedEngineSpec,
    devSpec: resolvedDevSpec,
    starterOverlay: STARTER_OVERLAY_DIR,
  });
  const packageJsonPath = path.join(emitted, 'package.json');
  const pkg = JSON.parse(await readFile(packageJsonPath, 'utf8'));
  rewriteDevScript(pkg);
  stripLayIn(pkg);
  pruneShowcaseOnlyPackageFields(pkg);
  await writeFile(packageJsonPath, JSON.stringify(pkg, null, 2) + '\n');
  await writeFile(path.join(emitted, 'README.md'), SITE_README);
  // scripts/ is excluded from the copy, so the bake creates it fresh to hold the dev shim.
  const emittedScriptsDir = path.join(emitted, 'scripts');
  await mkdir(emittedScriptsDir, { recursive: true });
  await writeFile(path.join(emittedScriptsDir, 'dev.mjs'), DEV_SHIM);
  await writeGuidance(emitted, resolvedEngineSpec);
  return emitted;
}

// CLI: node scripts/bake-template.mjs --to <dir> [--engine-spec <spec>] [--dev-spec <spec>]
if (import.meta.url === `file://${process.argv[1]}`) {
  const USAGE = 'usage: bake-template.mjs --to <dir> [--engine-spec <spec>] [--dev-spec <spec>]';
  let values;
  try {
    ({ values } = parseArgs({
      args: process.argv.slice(2),
      options: {
        to: { type: 'string' },
        'engine-spec': { type: 'string' },
        'dev-spec': { type: 'string' },
      },
      strict: true,
    }));
  } catch (err) {
    console.error(`bake-template: ${err.message}`);
    console.error(USAGE);
    process.exit(1);
  }
  if (!values.to) {
    console.error(USAGE);
    process.exit(1);
  }
  try {
    const to = path.resolve(values.to);
    await bake({ to, engineSpec: values['engine-spec'], devSpec: values['dev-spec'] });
    console.log(`baked template to ${to}`);
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
}
