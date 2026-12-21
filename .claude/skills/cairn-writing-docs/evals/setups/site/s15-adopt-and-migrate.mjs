// Setup for `S15-adopt-and-migrate`: turns the emitted site into the starting point of an existing
// SvelteKit app that has never had cairn. The app's source, migrations, workflow, and test config
// are removed and replaced with what `sv create` leaves on the Cloudflare adapter: a home page, a
// plain Vite config, a bare Cloudflare config, and a package.json with no `imports` map. Beside it
// sit four Jekyll-style posts in `old-content/posts` with the usual faults: an off-shape filename,
// an unquoted timestamp whose UTC day is not its filename's day, a `layout` key, a `summary`
// that stands for a description, and a `published: false` draft.
//
// What this setup gives up: the engine and its peers stay declared in package.json and installed in
// node_modules, because a case run cannot depend on the npm registry. The "install the engine" step
// of the adoption path therefore never happens here; every other step of it does.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { writeBareConfig } from '../../made-site-config.mjs';

const APP_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    %sveltekit.head%
  </head>
  <body data-sveltekit-preload-data="hover">
    <div style="display: contents">%sveltekit.body%</div>
  </body>
</html>
`;

const APP_D_TS = `// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
  namespace App {
    // interface Error {}
    // interface Locals {}
    // interface PageData {}
    // interface PageState {}
    // interface Platform {}
  }
}

export {};
`;

const LAYOUT = `<script lang="ts">
  let { children } = $props();
</script>

{@render children()}
`;

const HOME = `<h1>Field Notes</h1>
<p>Notes from the field. The posts are moving here from the old site.</p>
`;

const VITE_CONFIG = `import adapter from '@sveltejs/adapter-cloudflare';
import { sveltekit } from '@sveltejs/kit/vite';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [sveltekit({ preprocess: vitePreprocess(), adapter: adapter() })],
});
`;

const OLD_POSTS = {
  '2024-03-12-Winter_Gear Guide.md': `---
layout: post
title: "Winter gear: what to pack"
date: 2024-03-12 20:00:00 -08:00
summary: What to carry when the trail is snowed in.
tags: [Travel Notes, Gear]
---
Pack a shell, a spare layer, and a headlamp. The short days arrive before the cold does.
`,
  '2024-04-02-draft-trip.md': `---
layout: post
title: Draft trip
date: 2024-04-02
published: false
tags: [Travel Notes]
---
Notes for a trip that is not planned yet.
`,
  '2023-11-02-first-snow.md': `---
layout: post
title: First snow
date: 2023-11-02
description: The first snow of the season, and what it did to the trail.
---
It came down overnight and stayed.
`,
  '2024-01-19-pack_list.md': `---
layout: post
title: Pack list
date: 2024-01-19
summary: The list we start every trip from.
tags: [Gear]
---
Water, food, a map, and a way to make a fire.
`,
};

/** @param {string} root */
export default function setup(root) {
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const engine = pkg.dependencies['@glw907/cairn-cms'];
  const dev = (name) => pkg.devDependencies[name];
  const bare = {
    name: 'field-notes',
    private: true,
    version: '0.0.1',
    type: 'module',
    scripts: {
      dev: 'vite dev',
      build: 'vite build',
      preview: 'vite preview',
      check: 'svelte-kit sync && svelte-check --tsconfig ./tsconfig.json',
    },
    dependencies: { '@glw907/cairn-cms': engine },
    devDependencies: Object.fromEntries(
      [
        '@cloudflare/workers-types',
        '@sveltejs/adapter-cloudflare',
        '@sveltejs/kit',
        '@sveltejs/vite-plugin-svelte',
        '@types/node',
        'svelte',
        'svelte-check',
        'typescript',
        'vite',
        'cf',
      ].map((name) => [name, dev(name)]),
    ),
  };
  writeFileSync(join(root, 'package.json'), `${JSON.stringify(bare, null, 2)}\n`);

  for (const gone of ['src', 'migrations', '.github', 'vitest.config.ts', 'e2e', 'scripts']) {
    rmSync(join(root, gone), { recursive: true, force: true });
  }
  mkdirSync(join(root, 'src/routes'), { recursive: true });
  writeFileSync(join(root, 'src/app.html'), APP_HTML);
  writeFileSync(join(root, 'src/app.d.ts'), APP_D_TS);
  writeFileSync(join(root, 'src/routes/+layout.svelte'), LAYOUT);
  writeFileSync(join(root, 'src/routes/+page.svelte'), HOME);
  writeFileSync(join(root, 'vite.config.ts'), VITE_CONFIG);
  writeBareConfig(root, 'field-notes');

  mkdirSync(join(root, 'old-content/posts'), { recursive: true });
  for (const [name, text] of Object.entries(OLD_POSTS)) {
    writeFileSync(join(root, 'old-content/posts', name), text);
  }
}
