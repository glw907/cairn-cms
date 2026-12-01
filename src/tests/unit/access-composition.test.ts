// Task 3 (admin access map): defineAccess validates a map's shape and role vocabulary at
// construction (auth-access.test.ts); validateAccessComposition is the second stage, needing the
// site's real concept list and engine-route table, so it fails loud at server start rather than
// silently never gating (or never being reachable) at request time. Mirrors
// nav-layout-validate.test.ts's own direct-call and wired-at-construction split.
import { describe, it, expect, vi } from 'vitest';
import { validateAccessComposition } from '../../lib/sveltekit/admin-nav.js';
import { createContentRoutesInternal } from '../../lib/sveltekit/content-routes.js';
import { runtime } from './_content-harness.js';
import { log } from '../../lib/log/index.js';
import type { AccessMap } from '../../lib/auth/access.js';

const CONCEPT_IDS = ['posts', 'pages'];

describe('validateAccessComposition: construction throws', () => {
  it('rejects a screen-id key that names neither a concept nor a fixed engine screen', () => {
    const access: AccessMap = { bogus: ['owner'] };
    expect(() => validateAccessComposition(access, { conceptIds: CONCEPT_IDS })).toThrow(
      /access: "bogus" is neither a declared concept nor one of the fixed engine screens/,
    );
  });

  it('accepts a declared concept id', () => {
    const access: AccessMap = { posts: ['owner'] };
    expect(() => validateAccessComposition(access, { conceptIds: CONCEPT_IDS })).not.toThrow();
  });

  it('accepts every fixed engine screen this pass enforces', () => {
    const access: AccessMap = { media: ['owner'], vocabulary: ['owner'], nav: ['owner'], settings: ['owner'] };
    expect(() => validateAccessComposition(access, { conceptIds: CONCEPT_IDS })).not.toThrow();
  });

  it('rejects an href key that collides with a built-in admin route', () => {
    const access: AccessMap = { '/admin/media': ['owner'] };
    expect(() => validateAccessComposition(access, { conceptIds: CONCEPT_IDS })).toThrow(
      /access: href "\/admin\/media" collides with cairn's built-in "media" view/,
    );
  });

  it('accepts an href key that names no built-in route', () => {
    const access: AccessMap = { '/admin/money': ['owner'] };
    expect(() => validateAccessComposition(access, { conceptIds: CONCEPT_IDS })).not.toThrow();
  });
});

describe('validateAccessComposition: wired at admin construction', () => {
  it('throws building createContentRoutesInternal from a runtime carrying a bad access map', () => {
    expect(() => createContentRoutesInternal({ runtime: runtime({ access: { bogus: ['owner'] } }) })).toThrow(
      /access: "bogus" is neither a declared concept/,
    );
  });

  it('does not throw building createContentRoutesInternal from a runtime carrying a valid access map', () => {
    expect(() => createContentRoutesInternal({ runtime: runtime({ access: { posts: ['owner'], media: ['owner'] } }) })).not.toThrow();
  });

  it('skips validation entirely when access is undeclared, the common case', () => {
    expect(() => createContentRoutesInternal({ runtime: runtime() })).not.toThrow();
  });
});

describe('validateAccessComposition: the unmapped-screen warning (Task 10)', () => {
  it('warns naming every concept and fixed screen a partial map leaves unmapped', () => {
    const warnSpy = vi.spyOn(log, 'warn').mockImplementation(() => {});
    const access: AccessMap = { posts: ['owner'] };
    validateAccessComposition(access, { conceptIds: CONCEPT_IDS });
    expect(warnSpy).toHaveBeenCalledWith('config.access_unmapped', {
      unmapped: ['media', 'nav', 'pages', 'settings', 'vocabulary'],
    });
    warnSpy.mockRestore();
  });

  it('stays silent when the map covers every concept and every fixed screen', () => {
    const warnSpy = vi.spyOn(log, 'warn').mockImplementation(() => {});
    const access: AccessMap = {
      posts: ['owner'],
      pages: ['owner'],
      media: ['owner'],
      vocabulary: ['owner'],
      nav: ['owner'],
      settings: ['owner'],
    };
    validateAccessComposition(access, { conceptIds: CONCEPT_IDS });
    expect(warnSpy).not.toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  it('stays silent for a map of href keys alone, which declares nothing about the engine screens', () => {
    const warnSpy = vi.spyOn(log, 'warn').mockImplementation(() => {});
    const access: AccessMap = { '/admin/money': ['owner'] };
    validateAccessComposition(access, { conceptIds: CONCEPT_IDS });
    expect(warnSpy).not.toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  it('does not count an href key toward coverage once a screen key makes the map partial', () => {
    const warnSpy = vi.spyOn(log, 'warn').mockImplementation(() => {});
    const access: AccessMap = { '/admin/money': ['owner'], posts: ['owner'] };
    validateAccessComposition(access, { conceptIds: CONCEPT_IDS });
    expect(warnSpy).toHaveBeenCalledWith('config.access_unmapped', {
      unmapped: ['media', 'nav', 'pages', 'settings', 'vocabulary'],
    });
    warnSpy.mockRestore();
  });
});
