// The stale-copy check on the three site-config saves. Each load returns the `version` of its own
// section of the committed config, and a save that posts an older version answers 409 and commits
// nothing. A change to another section, another menu, or a runtime default leaves a version current,
// so it never refuses a save. A commit that loses the race to another commit answers with the
// save-again sentence, since a second try reads the new head.
import { describe, it, expect, afterEach, vi } from 'vitest';
import { GithubDouble } from './_github-double.js';
import { createNavRoutes } from '../../lib/sveltekit/nav-routes.js';
import { createContentRoutesInternal } from '../../lib/sveltekit/content-routes.js';
import { parseSiteConfig, readVocabulary } from '../../lib/nav/site-config.js';
import { resetKeyHealthForTest } from '../../lib/sveltekit/tidy-key-health.js';
import { runtime as baseRuntime, contentEvent, expectRedirect } from './_content-harness.js';
import type { CairnRuntime } from '../../lib/site/types.js';
import type { TidyClient } from '../../lib/sveltekit/content-routes.js';
import { siteConfigSectionVersion } from '../../lib/sveltekit/content-routes-settings.js';

const CONFIG_PATH = 'src/lib/site.config.yaml';
const STALE = 'Someone else saved a change here after you opened this page. Reload to see it. Reloading clears your edits.';
const UNREAD =
  "This page couldn't read the saved settings when it opened, so saving now could overwrite them. Reload to try again. Reloading clears your edits.";
const RACE = 'Another change was saved at the same moment. Save again.';

const MENUS = ['menus:', '  primary:', '    - label: Old', '  footer:', '    - label: Feed'];
const TIDY = ['tidy:', '  enabled: true', '  conventions:', '    oxfordComma: always'];
const VOCABULARY = ['vocabulary:', '  - value: svelte', '    label: Svelte'];

/** The committed config from its three sections, each replaceable so a test can change one. */
function config(over: { menus?: string[]; tidy?: string[]; vocabulary?: string[] } = {}): string {
  return ['siteName: S', ...(over.menus ?? MENUS), ...(over.tidy ?? TIDY), ...(over.vocabulary ?? VOCABULARY), ''].join('\n');
}

function runtime(over: Partial<CairnRuntime> = {}): CairnRuntime {
  return baseRuntime({
    concepts: [],
    navMenus: [
      { menuName: 'primary', label: 'Primary nav', maxDepth: 2 },
      { menuName: 'footer', label: 'Footer', maxDepth: 1 },
    ],
    tidy: { enabled: true },
    ...over,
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

function seeded(raw = config()): GithubDouble {
  const gh = new GithubDouble({ main: { [CONFIG_PATH]: raw } });
  gh.install();
  return gh;
}

function navLoadEvent() {
  return contentEvent({ url: 'https://t.example/admin/nav/primary' });
}

function navSave(version: string | undefined, label = 'Home') {
  const form: Record<string, string> = { tree: JSON.stringify([{ label, url: '/' }]) };
  if (version !== undefined) form.version = version;
  return contentEvent({ url: 'https://t.example/admin/nav/primary', form });
}

function settingsLoadEvent() {
  return contentEvent({ url: 'https://t.example/admin/settings', env: { ANTHROPIC_API_KEY: 'sk-test' } });
}

function settingsSave(version: string) {
  return contentEvent({
    url: 'https://t.example/admin/settings',
    form: { conventions: JSON.stringify({ oxfordComma: 'never' }), version },
  });
}

function vocabularySave(version: string) {
  return contentEvent({
    url: 'https://t.example/admin/vocabulary',
    form: {
      vocabulary: JSON.stringify([
        { value: 'svelte', label: 'Svelte' },
        { value: 'rust', label: 'Rust' },
      ]),
      version,
    },
  });
}

/** Whether the double saw a commit created, the first write of the Git Data sequence. */
function committed(gh: GithubDouble): boolean {
  return gh.calls.some((c) => c.method === 'POST' && c.url.endsWith('/git/commits'));
}

type Refusal = { status: number; data: { error: string } };

afterEach(() => {
  vi.restoreAllMocks();
  resetKeyHealthForTest();
});

describe('a save made against an older copy', () => {
  it('refuses a navigation save made against an older menu', async () => {
    const gh = seeded();
    const routes = createNavRoutes({ runtime: runtime() });
    const { version } = await routes.navLoad(navLoadEvent(), 'primary');
    gh.commit('main', CONFIG_PATH, config({ menus: ['menus:', '  primary:', '    - label: Theirs', '  footer:', '    - label: Feed'] }));
    const result = (await routes.navSaveAction(navSave(version), 'primary')) as unknown as Refusal;
    expect(result.status).toBe(409);
    expect(result.data.error).toBe(STALE);
    expect(gh.read('main', CONFIG_PATH)).toContain('label: Theirs');
  });

  it('refuses a tidy settings save made against an older tidy block', async () => {
    const gh = seeded();
    const routes = createContentRoutesInternal({ runtime: runtime(), tidyClient: validTidyClient });
    const { version } = await routes.settingsLoad(settingsLoadEvent());
    gh.commit('main', CONFIG_PATH, config({ tidy: ['tidy:', '  enabled: true', '  conventions:', '    oxfordComma: sometimes'] }));
    const result = (await routes.settingsSaveAction(settingsSave(version))) as unknown as Refusal;
    expect(result.status).toBe(409);
    expect(result.data.error).toBe(STALE);
    expect(parseSiteConfig(gh.read('main', CONFIG_PATH)!).tidy?.conventions?.oxfordComma).toBe('sometimes');
  });

  it('refuses a tag save made against an older vocabulary', async () => {
    const gh = seeded();
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const { version } = await routes.vocabularyLoad(contentEvent({ url: 'https://t.example/admin/vocabulary' }));
    gh.commit('main', CONFIG_PATH, config({ vocabulary: ['vocabulary:', '  - value: svelte', '    label: Svelte JS'] }));
    const result = (await routes.vocabularySaveAction(vocabularySave(version))) as unknown as Refusal;
    expect(result.status).toBe(409);
    expect(result.data.error).toBe(STALE);
    expect(readVocabulary(parseSiteConfig(gh.read('main', CONFIG_PATH)!))).toEqual([{ value: 'svelte', label: 'Svelte JS' }]);
  });

  it('commits nothing when the version is stale', async () => {
    const gh = seeded();
    const routes = createNavRoutes({ runtime: runtime() });
    const { version } = await routes.navLoad(navLoadEvent(), 'primary');
    const theirs = config({ menus: ['menus:', '  primary:', '    - label: Theirs', '  footer:', '    - label: Feed'] });
    gh.commit('main', CONFIG_PATH, theirs);
    const headBefore = gh.headSha('main');
    gh.calls.length = 0;
    const result = (await routes.navSaveAction(navSave(version), 'primary')) as unknown as Refusal;
    expect(result.status).toBe(409);
    expect(committed(gh)).toBe(false);
    expect(gh.headSha('main')).toBe(headBefore);
    expect(gh.read('main', CONFIG_PATH)).toBe(theirs);
  });

  it('refuses a save from a screen that could not read the config in its own words', async () => {
    const gh = seeded();
    const routes = createNavRoutes({ runtime: runtime() });
    // The load's read fails, so the screen opens on an empty menu with the unread version.
    vi.mocked(fetch).mockRejectedValueOnce(new Error('GitHub is down'));
    const { version, tree } = await routes.navLoad(navLoadEvent(), 'primary');
    expect(tree).toEqual([]);
    expect(version).toBe('unread');
    const headBefore = gh.headSha('main');
    const result = (await routes.navSaveAction(navSave(version), 'primary')) as unknown as Refusal;
    expect(result.status).toBe(409);
    expect(result.data.error).toBe(UNREAD);
    expect(gh.headSha('main')).toBe(headBefore);
    expect(gh.read('main', CONFIG_PATH)).toContain('label: Old');
  });

  it('saves a post whose version is empty', async () => {
    const gh = seeded();
    const routes = createContentRoutesInternal({ runtime: runtime() });
    gh.commit('main', CONFIG_PATH, config({ vocabulary: ['vocabulary:', '  - value: svelte', '    label: Svelte JS'] }));
    const { location } = await expectRedirect(() => routes.vocabularySaveAction(vocabularySave('')));
    expect(location).toBe('/admin/vocabulary?saved=1');
    expect(readVocabulary(parseSiteConfig(gh.read('main', CONFIG_PATH)!)).map((e) => e.value)).toEqual(['svelte', 'rust']);
  });
});

describe('a version covers only its own section', () => {
  it('saves a menu when the tidy block or the vocabulary changed', async () => {
    const gh = seeded();
    const routes = createNavRoutes({ runtime: runtime() });
    const { version } = await routes.navLoad(navLoadEvent(), 'primary');
    gh.commit(
      'main',
      CONFIG_PATH,
      config({
        tidy: ['tidy:', '  enabled: true', '  conventions:', '    oxfordComma: never'],
        vocabulary: ['vocabulary:', '  - value: rust', '    label: Rust'],
      }),
    );
    const { location } = await expectRedirect(() => routes.navSaveAction(navSave(version), 'primary'));
    expect(location).toBe('/admin/nav/primary?saved=1');
    expect(gh.read('main', CONFIG_PATH)).toContain('label: Home');
  });

  it('saves tidy settings when a menu or the vocabulary changed', async () => {
    const gh = seeded();
    const routes = createContentRoutesInternal({ runtime: runtime(), tidyClient: validTidyClient });
    const { version } = await routes.settingsLoad(settingsLoadEvent());
    gh.commit(
      'main',
      CONFIG_PATH,
      config({
        menus: ['menus:', '  primary:', '    - label: Theirs'],
        vocabulary: ['vocabulary:', '  - value: rust', '    label: Rust'],
      }),
    );
    const { location } = await expectRedirect(() => routes.settingsSaveAction(settingsSave(version)));
    expect(location).toBe('/admin/settings?saved=1');
    expect(parseSiteConfig(gh.read('main', CONFIG_PATH)!).tidy?.conventions?.oxfordComma).toBe('never');
  });

  it('saves tags when a menu or the tidy block changed', async () => {
    const gh = seeded();
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const { version } = await routes.vocabularyLoad(contentEvent({ url: 'https://t.example/admin/vocabulary' }));
    gh.commit(
      'main',
      CONFIG_PATH,
      config({
        menus: ['menus:', '  primary:', '    - label: Theirs'],
        tidy: ['tidy:', '  enabled: true', '  conventions:', '    oxfordComma: never'],
      }),
    );
    const { location } = await expectRedirect(() => routes.vocabularySaveAction(vocabularySave(version)));
    expect(location).toBe('/admin/vocabulary?saved=1');
    expect(readVocabulary(parseSiteConfig(gh.read('main', CONFIG_PATH)!)).map((e) => e.value)).toEqual(['svelte', 'rust']);
  });

  it('saves a menu when another menu in the file changed', async () => {
    const gh = seeded();
    const routes = createNavRoutes({ runtime: runtime() });
    const { version } = await routes.navLoad(navLoadEvent(), 'primary');
    gh.commit('main', CONFIG_PATH, config({ menus: ['menus:', '  primary:', '    - label: Old', '  footer:', '    - label: Feeds'] }));
    const { location } = await expectRedirect(() => routes.navSaveAction(navSave(version), 'primary'));
    expect(location).toBe('/admin/nav/primary?saved=1');
    const saved = gh.read('main', CONFIG_PATH)!;
    expect(saved).toContain('label: Home');
    expect(saved).toContain('label: Feeds');
  });

  it('saves tidy settings when a runtime default changed and the file did not', async () => {
    const gh = seeded();
    const before = createContentRoutesInternal({
      runtime: runtime({ tidy: { enabled: true, conventions: { timeFormat: '5 PM' } } }),
      tidyClient: validTidyClient,
    });
    const { version } = await before.settingsLoad(settingsLoadEvent());
    resetKeyHealthForTest();
    // A deploy changes the runtime's default conventions and leaves the committed file alone.
    const after = createContentRoutesInternal({
      runtime: runtime({ tidy: { enabled: true, conventions: { timeFormat: '5 p.m.' } } }),
      tidyClient: validTidyClient,
    });
    expect((await after.settingsLoad(settingsLoadEvent())).version).toBe(version);
    const { location } = await expectRedirect(() => after.settingsSaveAction(settingsSave(version)));
    expect(location).toBe('/admin/settings?saved=1');
    expect(parseSiteConfig(gh.read('main', CONFIG_PATH)!).tidy?.conventions?.oxfordComma).toBe('never');
  });
});

describe('a commit that loses the race', () => {
  it('answers a commit that lost the race with the save-again sentence', async () => {
    const gh = seeded();
    const routes = createNavRoutes({ runtime: runtime() });
    const { version } = await routes.navLoad(navLoadEvent(), 'primary');
    // Another commit lands between this save's read and its ref update, so the version still
    // matches and only the fresh-head guard can catch it.
    gh.beforeNextRefPatch(() => gh.commit('main', 'README.md', 'other'));
    const result = (await routes.navSaveAction(navSave(version), 'primary')) as unknown as Refusal;
    expect(result.status).toBe(409);
    expect(result.data.error).toBe(RACE);
    expect(gh.read('main', CONFIG_PATH)).not.toContain('label: Home');
  });
});

describe('the section version', () => {
  it('reads a menu named like an object member from the file, not the prototype', async () => {
    const before = await siteConfigSectionVersion('siteName: S\nmenus:\n  constructor:\n    - label: A\n', { menu: 'constructor' });
    const after = await siteConfigSectionVersion('siteName: S\nmenus:\n  constructor:\n    - label: B\n', { menu: 'constructor' });
    expect(before).not.toBe(after);
    expect(await siteConfigSectionVersion('siteName: S\nmenus: {}\n', { menu: 'constructor' })).toBe('absent');
  });

  it('digests the whole file when a section refers to itself', async () => {
    const raw = 'siteName: S\nvocabulary: &v\n  - value: x\n    nested: *v\n';
    const version = await siteConfigSectionVersion(raw, 'vocabulary');
    expect(version).toMatch(/^[0-9a-f]{64}$/);
    expect(await siteConfigSectionVersion(`${raw}# edited\n`, 'vocabulary')).not.toBe(version);
  });
});
