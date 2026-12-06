// A site that posts its own settings form, with no `version` field, keeps saving. These pins hold the
// three site-config saves (a navigation menu, the tidy conventions, and the tag vocabulary) to
// committing a post that carries only the payload, so a stale-copy check never refuses a form that
// predates it.
import { describe, it, expect, afterEach, vi } from 'vitest';
import { GithubDouble } from './_github-double.js';
import { createNavRoutes } from '../../lib/sveltekit/nav-routes.js';
import { createContentRoutesInternal } from '../../lib/sveltekit/content-routes.js';
import { parseSiteConfig, readVocabulary } from '../../lib/nav/site-config.js';
import { runtime as baseRuntime, contentEvent, expectRedirect } from './_content-harness.js';
import type { CairnRuntime } from '../../lib/site/types.js';

const CONFIG_PATH = 'src/lib/site.config.yaml';

const SEED_YAML = [
  'siteName: S',
  'menus:',
  '  primary:',
  '    - label: Old',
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

function seeded(): GithubDouble {
  const gh = new GithubDouble({ main: { [CONFIG_PATH]: SEED_YAML } });
  gh.install();
  return gh;
}

afterEach(() => vi.restoreAllMocks());

describe('a settings post with no version', () => {
  it('saves a navigation post that carries no version', async () => {
    const gh = seeded();
    const routes = createNavRoutes({ runtime: runtime() });
    const event = contentEvent({
      url: 'https://t.example/admin/nav/primary',
      form: { tree: JSON.stringify([{ label: 'Home', url: '/' }]) },
    });
    const { location } = await expectRedirect(() => routes.navSaveAction(event, 'primary'));
    expect(location).toBe('/admin/nav/primary?saved=1');
    expect(gh.read('main', CONFIG_PATH)).toContain('label: Home');
  });

  it('saves a tidy settings post that carries no version', async () => {
    const gh = seeded();
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const event = contentEvent({
      url: 'https://t.example/admin/settings',
      form: { conventions: JSON.stringify({ oxfordComma: 'never' }) },
    });
    const { location } = await expectRedirect(() => routes.settingsSaveAction(event));
    expect(location).toBe('/admin/settings?saved=1');
    expect(parseSiteConfig(gh.read('main', CONFIG_PATH)!).tidy?.conventions?.oxfordComma).toBe('never');
  });

  it('saves a tags post that carries no version', async () => {
    const gh = seeded();
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const event = contentEvent({
      url: 'https://t.example/admin/vocabulary',
      form: {
        vocabulary: JSON.stringify([
          { value: 'svelte', label: 'Svelte' },
          { value: 'rust', label: 'Rust' },
        ]),
      },
    });
    const { location } = await expectRedirect(() => routes.vocabularySaveAction(event));
    expect(location).toBe('/admin/vocabulary?saved=1');
    expect(readVocabulary(parseSiteConfig(gh.read('main', CONFIG_PATH)!)).map((e) => e.value)).toEqual([
      'svelte',
      'rust',
    ]);
  });
});
