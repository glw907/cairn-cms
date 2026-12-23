import { tmpdir } from 'node:os';
import path from 'node:path';
import { defineConfig } from '@playwright/test';

// Another project on this workstation can hold port 4173, so a fixed port would let a local e2e
// run connect to that project's server and silently test the wrong site. E2E_PORT overrides the
// port for a local run; CI never sets it, so CI keeps the 4173 default.
const E2E_PORT = process.env.E2E_PORT ?? '4173';

/** The port of the showcase copy that serves the empty first-run site, two above the first. */
const EMPTY_PORT = Number(E2E_PORT) + 2;

/** Where `e2e/pennant-copy.mjs` writes the empty site's copy, keyed by port as the Pennant copy is. */
const EMPTY_COPY = path.join(tmpdir(), `cairn-empty-showcase-${EMPTY_PORT}`);

/** The port of the showcase copy that wears Pennant, four above the first. */
const PENNANT_PORT = Number(E2E_PORT) + 4;

/** The origin `pennant-visual.spec.ts` reads its pages from. */
export const PENNANT_ORIGIN = `http://localhost:${PENNANT_PORT}`;

/** Where `e2e/pennant-copy.mjs` writes that copy, keyed by port so two local runs never share it. */
const PENNANT_COPY = path.join(tmpdir(), `cairn-pennant-showcase-${PENNANT_PORT}`);

/** The port of the showcase copy that wears Survey, six above the first. */
const SURVEY_PORT = Number(E2E_PORT) + 6;

/** The origin `survey-visual.spec.ts` reads its pages from. */
export const SURVEY_ORIGIN = `http://localhost:${SURVEY_PORT}`;

/** Where `e2e/pennant-copy.mjs` writes that copy, keyed by port as the Pennant copy is. */
const SURVEY_COPY = path.join(tmpdir(), `cairn-survey-showcase-${SURVEY_PORT}`);

export default defineConfig({
  // CI's renderer produces run-to-run anti-aliasing jitter of a few dozen pixels;
  // baselines are CI-canonical (the regen dispatch), and a much lower allowance would go
  // flaky on that jitter. The cost is a defect-size floor, and the floor is easy to
  // underestimate: a 1.5px shift on a 16px icon measured 51 differing pixels, which
  // passes at 120 and never rewrites the baseline (measured 2026-08-07 on the admin edit
  // page at 1440). So a green screenshot run is not evidence that a small-footprint
  // defect class is absent. A defect whose whole footprint fits under the floor needs a
  // gate that measures geometry; for vertical alignment that gate is the library's
  // src/tests/component/vertical-alignment-recipes.test.ts. Re-costing this number is a
  // ROADMAP item, since it moves every baseline decision in the suite at once.
  expect: { toHaveScreenshot: { maxDiffPixels: 120 } },
  testDir: 'e2e',
  // The dev backend (the fake-github recorder, the fake R2 bucket) is module-level singleton state
  // on the one served worker, and several specs commit to the same seed post on the same branch. A
  // parallel run lets one spec's save overwrite /test/last-commit between another spec's save and its
  // read. Run the e2e suite on one worker so each spec reads back its commit deterministically.
  workers: 1,
  fullyParallel: false,
  // Retry on CI only. The spellcheck spec streams a 1.5MB dictionary into wasm on first lint, which
  // intermittently exceeds its budget on a loaded CI runner; a retry clears the transient slowness
  // without weakening any assertion. Locally (reuseExistingServer) retries stay off for fast feedback.
  retries: process.env.CI ? 2 : 0,
  // Run a production build with VITE_CAIRN_E2E=1 so the build-foldable e2e gate includes the dev
  // backend, then serve it through `vite preview`, which runs the Build Output in workerd, the
  // runtime it deploys to. A default build (no flag) folds the backend out; this flagged build keeps
  // it in for the specs, which exercise the real production output path.
  //
  // Three values reach the Worker only from the preview's environment. A flagged build declares
  // each as a secret in cloudflare.config.ts, and `vite preview` fills a declared secret from its
  // process environment; a default build declares none of them, so no later serve inherits one.
  // CAIRN_DEV_BACKEND=1 is the dev-backend opt-in. CAIRN_DEV_CONTENT=fixtures serves the dev
  // package's seeded content, which the specs assert; unset, the dev backend reads the working tree,
  // which workerd cannot. PUBLIC_ORIGIN follows E2E_PORT, so minted preview links point back at
  // the server that minted them.
  //
  // Each preview binds 127.0.0.1, which a browser and curl reach as `localhost` too. Left to
  // itself, Vite binds the one address `localhost` resolves to first, which can be ::1 alone, and
  // the CSRF specs post to the 127.0.0.1 address.
  //
  // Each entry serves its own folder, so each has its own local state (`.cloudflare/state` under
  // that folder) and its own Vite lock. The adapter takes no inspector port, and the Vite plugin
  // takes the first free one from 9229. Playwright starts the entries in order, each once the one
  // before answers, so two never race for the same port. Locally an existing listener on any port
  // is reused (reuseExistingServer is true outside CI), so a stale build can serve the specs, which
  // is why the e2e line refuses to start when a port is held.
  webServer: [
    {
      command: [
        'VITE_CAIRN_E2E=1 npm run build',
        `CAIRN_DEV_BACKEND=1 CAIRN_DEV_CONTENT=fixtures PUBLIC_ORIGIN=http://localhost:${E2E_PORT} npx vite preview --port ${E2E_PORT} --strictPort --host 127.0.0.1`,
      ].join(' && '),
      port: Number(E2E_PORT),
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    // The second entry serves the showcase as an empty first-run site: CAIRN_DEV_CONTENT=empty
    // selects the dev backend's empty content, on the port two above the first. It builds a copy
    // outside the repository, as the Pennant entry does, so its state and its Vite lock are the
    // copy's and never the first entry's.
    {
      command: [
        `node e2e/pennant-copy.mjs ${EMPTY_COPY}`,
        `cd ${EMPTY_COPY}`,
        'npm run build:admin-css',
        'VITE_CAIRN_E2E=1 npx vite build --logLevel warn',
        `CAIRN_DEV_BACKEND=1 CAIRN_DEV_CONTENT=empty PUBLIC_ORIGIN=http://localhost:${EMPTY_PORT} npx vite preview --port ${EMPTY_PORT} --strictPort --host 127.0.0.1`,
      ].join(' && '),
      port: EMPTY_PORT,
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
    },
    // The third entry builds and serves a copy of the showcase whose record names Pennant, for
    // `pennant-visual.spec.ts`. The copy sits outside the repository and reaches the engine through
    // a link to the showcase's node_modules. `write-site.mjs --theme pennant` sets the copy's
    // `theme` key and writes its shells from the package, the way any site changes theme. It builds
    // under the same flag and serves with the same variables as the first entry, so the two suites
    // differ only in the theme.
    {
      command: [
        `node e2e/pennant-copy.mjs ${PENNANT_COPY}`,
        `node ../../scripts/build/write-site.mjs ${PENNANT_COPY} --theme pennant`,
        `cd ${PENNANT_COPY}`,
        'npm run build:admin-css',
        'VITE_CAIRN_E2E=1 npx vite build --logLevel warn',
        `CAIRN_DEV_BACKEND=1 CAIRN_DEV_CONTENT=fixtures PUBLIC_ORIGIN=${PENNANT_ORIGIN} npx vite preview --port ${PENNANT_PORT} --strictPort --host 127.0.0.1`,
      ].join(' && '),
      port: PENNANT_PORT,
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
    },
    // The fourth entry is the third with Survey in Pennant's place, for `survey-visual.spec.ts`.
    {
      command: [
        `node e2e/pennant-copy.mjs ${SURVEY_COPY}`,
        `node ../../scripts/build/write-site.mjs ${SURVEY_COPY} --theme survey`,
        `cd ${SURVEY_COPY}`,
        'npm run build:admin-css',
        'VITE_CAIRN_E2E=1 npx vite build --logLevel warn',
        `CAIRN_DEV_BACKEND=1 CAIRN_DEV_CONTENT=fixtures PUBLIC_ORIGIN=${SURVEY_ORIGIN} npx vite preview --port ${SURVEY_PORT} --strictPort --host 127.0.0.1`,
      ].join(' && '),
      port: SURVEY_PORT,
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
    },
  ],
  use: { baseURL: `http://localhost:${E2E_PORT}` },
});
