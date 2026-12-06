// Each site-config screen posts back the `version` its load returned. A test runs the real load
// against the in-memory GitHub, renders the screen with that data, submits it, and reads the form the
// request carries, so a screen that drops or rewrites the field fails here before a save could skip
// its stale-copy check.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import NavTree from '../../lib/admin/NavTree.svelte';
import CairnTidySettings from '../../lib/admin/CairnTidySettings.svelte';
import VocabularyAdmin from '../../lib/admin/VocabularyAdmin.svelte';
import { createNavRoutes } from '../../lib/sveltekit/nav-routes.js';
import { createContentRoutesInternal, type TidyClient } from '../../lib/sveltekit/content-routes.js';
import { resetKeyHealthForTest } from '../../lib/sveltekit/tidy-key-health.js';
import { GithubDouble } from '../unit/_github-double.js';
import { runtime as baseRuntime, contentEvent } from '../unit/_content-harness.js';
import { enhanceRuns, resetEnhance } from './_app-forms.js';
import type { CairnRuntime } from '../../lib/site/types.js';

const CONFIG_PATH = 'src/lib/site.config.yaml';

const SEED_YAML = [
  'siteName: S',
  'menus:',
  '  primary:',
  '    - label: Home',
  '      url: /',
  'tidy:',
  '  enabled: true',
  '  conventions:',
  '    oxfordComma: always',
  'vocabulary:',
  '  - value: svelte',
  '    label: Svelte',
  '',
].join('\n');

function runtime(): CairnRuntime {
  return baseRuntime({
    concepts: [],
    navMenus: [{ menuName: 'primary', label: 'Primary nav', maxDepth: 2 }],
    tidy: { enabled: true },
  });
}

/** A tidy client whose key probe passes, so the settings load opens its editor tier. */
function validTidyClient(): TidyClient {
  return {
    tidy: async () => {
      throw new Error('the settings load never tidies');
    },
    models: { list: async () => ({ data: [] }) },
  };
}

/** Click the screen's one submit button and return the form its request carried. */
async function postedForm(container: HTMLElement): Promise<FormData> {
  container.querySelector<HTMLButtonElement>('form button[type="submit"]')!.click();
  await expect.poll(() => enhanceRuns.length).toBe(1);
  return enhanceRuns[0].formData;
}

beforeEach(() => {
  resetEnhance();
  new GithubDouble({ main: { [CONFIG_PATH]: SEED_YAML } }).install();
});

afterEach(() => {
  vi.unstubAllGlobals();
  resetKeyHealthForTest();
});

describe('the version a screen posts', () => {
  it('posts the version the navigation load returned', async () => {
    const data = await createNavRoutes({ runtime: runtime() }).navLoad(
      contentEvent({ url: 'https://t.example/admin/nav/primary' }),
      'primary',
    );
    vi.unstubAllGlobals();
    expect(data.version).not.toBe('');
    const screen = await render(NavTree, { data });
    expect((await postedForm(screen.container)).get('version')).toBe(data.version);
  });

  it('posts the version the tidy settings load returned', async () => {
    const routes = createContentRoutesInternal({ runtime: runtime(), tidyClient: validTidyClient });
    const data = await routes.settingsLoad(
      contentEvent({ url: 'https://t.example/admin/settings', env: { ANTHROPIC_API_KEY: 'sk-test' } }),
    );
    vi.unstubAllGlobals();
    expect(data.enabled).toBe(true);
    expect(data.version).not.toBe('');
    const screen = await render(CairnTidySettings, { data });
    expect((await postedForm(screen.container)).get('version')).toBe(data.version);
  });

  it('posts the version the tags load returned', async () => {
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const data = await routes.vocabularyLoad(contentEvent({ url: 'https://t.example/admin/vocabulary' }));
    vi.unstubAllGlobals();
    expect(data.version).not.toBe('');
    const screen = await render(VocabularyAdmin, { data });
    expect((await postedForm(screen.container)).get('version')).toBe(data.version);
  });
});
