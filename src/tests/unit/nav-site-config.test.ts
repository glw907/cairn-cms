import { describe, it, expect } from 'vitest';
import {
  validateNavTree,
  parseSiteConfig,
  readMenu,
  setMenu,
  setTidy,
  validateVocabulary,
  readVocabulary,
  setVocabulary,
  resolveTidyConventions,
} from '../../lib/nav/site-config.js';
import { condition } from '../../lib/diagnostics/conditions.js';
import { CairnError } from '../../lib/diagnostics/error.js';

/** Run `fn`, which must throw, and return what it threw. */
function thrownBy(fn: () => unknown): unknown {
  try {
    fn();
  } catch (err) {
    return err;
  }
  throw new Error('expected a throw');
}

/** The shape every site-config refusal carries: the one condition, and the bare message as `detail`. */
function siteConfigInvalid(detail: string) {
  return { name: 'CairnError', conditionId: 'config.site-config-invalid', detail };
}

describe('validateNavTree', () => {
  it('normalizes a nested tree and keeps only known keys', () => {
    const tree = validateNavTree(
      [{ label: 'Home', url: '/', junk: 1 }, { label: 'Guides', children: [{ label: 'Start', url: '/start' }] }],
      2,
    );
    expect(tree).toEqual([
      { label: 'Home', url: '/' },
      { label: 'Guides', children: [{ label: 'Start', url: '/start' }] },
    ]);
  });

  it('keeps a label-only node (no url) as a grouping header', () => {
    expect(validateNavTree([{ label: 'Section' }], 1)).toEqual([{ label: 'Section' }]);
  });

  it('rejects a non-array', () => {
    expect(thrownBy(() => validateNavTree({}, 1))).toMatchObject(siteConfigInvalid('Navigation must be a list of items'));
  });

  it('carries the registered site-config condition id, as a CairnError', () => {
    let thrown: unknown;
    try {
      validateNavTree({}, 1);
    } catch (err) {
      thrown = err;
    }
    expect(thrown).toBeInstanceOf(CairnError);
    expect((thrown as CairnError).conditionId).toBe('config.site-config-invalid');
  });

  it('rejects an item with no label', () => {
    expect(() => validateNavTree([{ url: '/x' }], 1)).toThrow(/needs a label/);
  });

  it('rejects nesting deeper than maxDepth', () => {
    expect(() => validateNavTree([{ label: 'A', children: [{ label: 'B' }] }], 1)).toThrow(/deeper than 1/);
  });

  it('drops an empty children array rather than keeping the key', () => {
    expect(validateNavTree([{ label: 'A', children: [] }], 2)).toEqual([{ label: 'A' }]);
  });

  it('rejects a javascript: url', () => {
    expect(() => validateNavTree([{ label: 'X', url: 'javascript:alert(1)' }], 1)).toThrow(/URL must start with/i);
  });

  it('rejects a data: url', () => {
    expect(() => validateNavTree([{ label: 'X', url: 'data:text/html,<h1>hi</h1>' }], 1)).toThrow(/URL must start with/i);
  });

  it('accepts /path as a safe url', () => {
    expect(validateNavTree([{ label: 'X', url: '/path' }], 1)).toEqual([{ label: 'X', url: '/path' }]);
  });

  it('accepts #anchor as a safe url', () => {
    expect(validateNavTree([{ label: 'X', url: '#anchor' }], 1)).toEqual([{ label: 'X', url: '#anchor' }]);
  });

  it('accepts https://example.com as a safe url', () => {
    expect(validateNavTree([{ label: 'X', url: 'https://example.com' }], 1)).toEqual([{ label: 'X', url: 'https://example.com' }]);
  });

  it('accepts mailto:a@b.com as a safe url', () => {
    expect(validateNavTree([{ label: 'X', url: 'mailto:a@b.com' }], 1)).toEqual([{ label: 'X', url: 'mailto:a@b.com' }]);
  });

  it('accepts tel:+1234 as a safe url', () => {
    expect(validateNavTree([{ label: 'X', url: 'tel:+1234' }], 1)).toEqual([{ label: 'X', url: 'tel:+1234' }]);
  });

  it('rejects a label over 500 characters', () => {
    expect(() => validateNavTree([{ label: 'A'.repeat(501) }], 1)).toThrow(/label/i);
  });

  it('rejects a url over 2048 characters', () => {
    expect(() => validateNavTree([{ label: 'X', url: '/' + 'a'.repeat(2048) }], 1)).toThrow(/url/i);
  });
});

describe('parseSiteConfig', () => {
  it('parses a mapping with a siteName', () => {
    expect(parseSiteConfig('siteName: My Site\n')).toMatchObject({ siteName: 'My Site' });
  });

  it('throws on a non-mapping root', () => {
    expect(thrownBy(() => parseSiteConfig('- a\n- b\n'))).toMatchObject(siteConfigInvalid('Site config must be a YAML mapping'));
  });

  it('names config.site-config-invalid on a config that does not parse', () => {
    const err = thrownBy(() => parseSiteConfig('siteName: S\ntypoKey: 1\n')) as CairnError;
    expect(err.conditionId).toBe('config.site-config-invalid');
    expect(err.message).toBe(`${err.detail}. ${condition('config.site-config-invalid').remediation}`);
    expect(err.detail).toMatch(/^cairn: site config has an unrecognized key "typoKey"/);
  });

  it('throws when siteName is missing', () => {
    expect(() => parseSiteConfig('description: x\n')).toThrow(/needs a siteName/);
  });

  it('rejects a spellcheck key as unrecognized, listing the known keys', () => {
    expect(() => parseSiteConfig('siteName: S\nspellcheck:\n  dialect: en-GB\n')).toThrow(
      /unrecognized key "spellcheck"; known keys are siteName, description, author, locale, menus, tidy, vocabulary/,
    );
  });

  it('rejects a stale per-concept content block as unrecognized', () => {
    expect(() =>
      parseSiteConfig('siteName: S\ncontent:\n  posts:\n    permalink: /:year/:month/:slug\n    datePrefix: month\n'),
    ).toThrow(/unrecognized key "content"; known keys are/);
  });

  it('parses a content-free config', () => {
    expect(parseSiteConfig('siteName: S\nmenus:\n  primary: []\n')).toMatchObject({ siteName: 'S' });
  });

  it('throws on an unrecognized top-level key, naming the known keys', () => {
    expect(() => parseSiteConfig('siteName: S\ntypoKey: 1\n')).toThrow(
      /unrecognized key "typoKey"; known keys are/,
    );
  });

  it('rejects an adapter key (backend) as any unknown key, naming the known keys', () => {
    expect(() => parseSiteConfig('siteName: S\nbackend:\n  kind: github-app\n')).toThrow(
      /unrecognized key "backend"; known keys are/,
    );
  });

  it('accepts every known top-level key together', () => {
    const raw = [
      'siteName: S',
      'description: d',
      'author: a',
      'locale: en-US',
      'menus:',
      '  primary: []',
      'tidy:',
      '  enabled: false',
      'vocabulary: []',
      '',
    ].join('\n');
    expect(() => parseSiteConfig(raw)).not.toThrow();
  });
});

describe('the site-config condition', () => {
  it('carries the registered site-config condition id', () => {
    const err = thrownBy(() => parseSiteConfig('description: x\n')) as CairnError;
    expect(err.name).toBe('CairnError');
    expect(err.detail).toBe('Site config needs a siteName');
    expect(condition(err.conditionId).id).toBe('config.site-config-invalid');
  });
});

describe('editor-facing validation errors', () => {
  it('keep the message exactly as thrown in detail, with the registry remediation only in message', () => {
    const err = thrownBy(() => validateNavTree([{ label: 'x' }], 0)) as CairnError;
    expect(err.detail).toBe('Navigation is nested deeper than 0 levels');
    expect(err.message).toBe(`Navigation is nested deeper than 0 levels. ${condition('config.site-config-invalid').remediation}`);
  });
});

describe('readMenu', () => {
  it('returns the named menu validated', () => {
    const config = parseSiteConfig('siteName: S\nmenus:\n  primary:\n    - label: Home\n      url: /\n');
    expect(readMenu(config, 'primary', 2)).toEqual([{ label: 'Home', url: '/' }]);
  });

  it('returns an empty array when the menu is absent', () => {
    expect(readMenu(parseSiteConfig('siteName: S\n'), 'primary', 2)).toEqual([]);
  });
});

describe('setMenu', () => {
  it('replaces one menu and preserves every other top-level key', () => {
    const raw = 'siteName: S\ndescription: keep me\nmenus:\n  primary:\n    - label: Old\n  footer:\n    - label: Privacy\n      url: /privacy\n';
    const out = setMenu(raw, 'primary', [{ label: 'Home', url: '/' }]);
    const reparsed = parseSiteConfig(out);
    expect(reparsed.description).toBe('keep me');
    expect(readMenu(reparsed, 'primary', 2)).toEqual([{ label: 'Home', url: '/' }]);
    expect(readMenu(reparsed, 'footer', 2)).toEqual([{ label: 'Privacy', url: '/privacy' }]);
  });

  it('creates the menus map when the file has none yet', () => {
    const out = setMenu('siteName: S\n', 'primary', [{ label: 'Home', url: '/' }]);
    expect(readMenu(parseSiteConfig(out), 'primary', 2)).toEqual([{ label: 'Home', url: '/' }]);
  });

  it('throws when the root has no siteName', () => {
    expect(thrownBy(() => setMenu('description: x\n', 'primary', []))).toMatchObject(
      siteConfigInvalid('Site config must be a mapping with a siteName'),
    );
  });
});

describe('setTidy', () => {
  it('writes the conventions block and preserves comments and key order', () => {
    const raw = [
      '# the site config',
      'siteName: S',
      'description: keep me',
      'tidy:',
      '  # the developer-tier facts, never touched by the editor screen',
      '  enabled: true',
      '  model: claude-sonnet-4-6',
      '  conventions:',
      '    oxfordComma: always',
      '',
    ].join('\n');
    const out = setTidy(raw, { oxfordComma: 'always', timeFormat: '5 PM' });
    // The comments and the developer-tier facts round-trip; only conventions changed.
    expect(out).toContain('# the site config');
    expect(out).toContain('# the developer-tier facts');
    expect(out).toContain('enabled: true');
    expect(out).toContain('model: claude-sonnet-4-6');
    // siteName stays the first data key (key order preserved).
    expect(out.indexOf('siteName')).toBeLessThan(out.indexOf('description'));
    expect(out.indexOf('description')).toBeLessThan(out.indexOf('tidy:'));
    const reparsed = parseSiteConfig(out);
    expect(reparsed.description).toBe('keep me');
    expect(reparsed.tidy?.enabled).toBe(true);
    expect(reparsed.tidy?.model).toBe('claude-sonnet-4-6');
    expect(reparsed.tidy?.conventions).toEqual({ oxfordComma: 'always', timeFormat: '5 PM' });
  });

  it('drops a collapsed (undefined) multi-position toggle so the YAML carries only on toggles', () => {
    const out = setTidy('siteName: S\ntidy:\n  enabled: true\n', {
      oxfordComma: undefined,
      enDashRanges: false,
      smartQuotes: false,
      brandCaps: false,
    });
    const reparsed = parseSiteConfig(out);
    expect(reparsed.tidy?.conventions).toEqual({ enDashRanges: false, smartQuotes: false, brandCaps: false });
    expect(reparsed.tidy?.conventions).not.toHaveProperty('oxfordComma');
  });

  it('creates the tidy block when the file has none yet, leaving other keys intact', () => {
    const out = setTidy('siteName: S\ndescription: x\n', { oxfordComma: 'always' });
    const reparsed = parseSiteConfig(out);
    expect(reparsed.description).toBe('x');
    expect(reparsed.tidy?.conventions).toEqual({ oxfordComma: 'always' });
  });

  it('resolves a stale fixes key out of the conventions', () => {
    const parsed = parseSiteConfig('siteName: S\ntidy:\n  enabled: true\n  conventions:\n    fixes: false\n    oxfordComma: always\n');
    const resolved = resolveTidyConventions(parsed.tidy?.conventions);
    expect(resolved).not.toHaveProperty('fixes');
    expect(resolved.oxfordComma).toBe('always');
  });

  it('resolves an empty `conventions:` key (null) to the defaults without throwing', () => {
    const parsed = parseSiteConfig('siteName: S\ntidy:\n  enabled: true\n  conventions:\n');
    expect(resolveTidyConventions(parsed.tidy?.conventions)).toEqual({ enDashRanges: false, smartQuotes: false, brandCaps: false });
  });

  it('throws when the root has no siteName', () => {
    expect(thrownBy(() => setTidy('description: x\n', { oxfordComma: 'always' }))).toMatchObject(
      siteConfigInvalid('Site config must be a mapping with a siteName'),
    );
  });
});

describe('validateVocabulary', () => {
  it('accepts a well-formed vocabulary and returns it in input order', () => {
    expect(
      validateVocabulary([
        { value: 'web-design', label: 'Web Design' },
        { value: 'svelte', label: 'Svelte' },
      ]),
    ).toEqual([
      { value: 'web-design', label: 'Web Design' },
      { value: 'svelte', label: 'Svelte' },
    ]);
  });

  it('throws on a non-array', () => {
    expect(thrownBy(() => validateVocabulary({ value: 'a', label: 'A' }))).toMatchObject(
      siteConfigInvalid('Vocabulary must be a list of entries'),
    );
  });

  it('throws on a duplicate value', () => {
    expect(
      thrownBy(() =>
        validateVocabulary([
          { value: 'web-design', label: 'Web Design' },
          { value: 'web-design', label: 'Again' },
        ]),
      ),
    ).toMatchObject(siteConfigInvalid('Duplicate vocabulary value: web-design'));
  });

  it('throws on an empty label', () => {
    expect(thrownBy(() => validateVocabulary([{ value: 'web-design', label: '' }]))).toMatchObject(
      siteConfigInvalid('Each vocabulary entry needs a non-empty label'),
    );
  });

  it('throws on a non-slug value', () => {
    for (const bad of ['Web Design', 'WebDesign', 'web design', '-x']) {
      expect(thrownBy(() => validateVocabulary([{ value: bad, label: 'X' }]))).toMatchObject(
        siteConfigInvalid('Each vocabulary value must be a lowercase hyphenated slug (a-z, 0-9)'),
      );
    }
  });
});

describe('readVocabulary', () => {
  it('parses and returns a well-formed vocabulary from a config', () => {
    const config = parseSiteConfig('siteName: S\nvocabulary:\n  - value: web-design\n    label: Web Design\n');
    expect(readVocabulary(config)).toEqual([{ value: 'web-design', label: 'Web Design' }]);
  });

  it('returns [] when the key is absent', () => {
    expect(readVocabulary(parseSiteConfig('siteName: S\n'))).toEqual([]);
  });
});

describe('setVocabulary', () => {
  it('round-trips the vocabulary while preserving siteName and other keys', () => {
    const raw = 'siteName: S\ndescription: keep me\nmenus:\n  primary:\n    - label: Home\n      url: /\n';
    const out = setVocabulary(raw, [{ value: 'a', label: 'A' }]);
    const reparsed = parseSiteConfig(out);
    expect(reparsed.siteName).toBe('S');
    expect(reparsed.description).toBe('keep me');
    expect(reparsed.menus?.primary).toEqual([{ label: 'Home', url: '/' }]);
    expect(readVocabulary(reparsed)).toEqual([{ value: 'a', label: 'A' }]);
  });

  it('throws when the root has no siteName', () => {
    expect(thrownBy(() => setVocabulary('description: x\n', [{ value: 'a', label: 'A' }]))).toMatchObject(
      siteConfigInvalid('Site config must be a mapping with a siteName'),
    );
  });
});
