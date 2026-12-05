// Pins the words a site developer reads when a role, access, nav, cookie, publish-action, or
// identity declaration is refused. Each refusal's message opens with these words whatever class
// carries it, so a change of class cannot reword what the developer reads.
import { describe, it, expect } from 'vitest';
import { defineRoles } from '../../lib/auth/roles.js';
import { defineAccess, validateAccessRoles } from '../../lib/auth/access.js';
import { buildCookieName } from '../../lib/auth/crypto.js';
import { validateNavLayout, validateAccessComposition } from '../../lib/sveltekit/admin-nav.js';
import { normalizePublishActions } from '../../lib/sveltekit/publish-actions.js';
import { createAuthGuard } from '../../lib/sveltekit/guard.js';
import type { CairnRuntime } from '../../lib/site/types.js';
import type { NavLayout } from '../../lib/site/nav-layout.js';

/** The message `run` throws, or a marker the assertion below can never match. */
function refusal(run: () => unknown): string {
  try {
    run();
  } catch (err) {
    return err instanceof Error ? err.message : String(err);
  }
  return '(no refusal)';
}

const REFUSALS: Array<[string, () => unknown, string]> = [
  [
    'defineRoles',
    () => defineRoles({ owner: 'owner', clerk: { capability: 'editor', home: '/posts' } }),
    "defineRoles: role 'clerk' home must be an absolute /admin-prefixed path; start home with /admin, such as /admin/posts",
  ],
  [
    'defineAccess',
    () => defineAccess(undefined, { '/admin/money/': ['owner'] }),
    "defineAccess: key '/admin/money/' may not carry a trailing slash",
  ],
  [
    'validateAccessRoles',
    () => validateAccessRoles({ '/admin/money': ['treasurer'] }, undefined),
    'access: "/admin/money" names role "treasurer", which the role vocabulary does not declare; declare "treasurer" in defineRoles, or remove it from this rule',
  ],
  [
    'buildCookieName',
    () => buildCookieName('__Host-session', true),
    'buildCookieName: base "__Host-session" already carries a __Host- or __Secure- prefix; pass the unprefixed base and let buildCookieName apply it',
  ],
  [
    'the navLayout validator',
    () =>
      validateNavLayout([{ label: ' ', children: [] }] as NavLayout, {
        conceptIds: ['posts'],
        navMenuCount: 0,
      }),
    'navLayout: a section label cannot be blank',
  ],
  [
    'the access validator',
    () => validateAccessComposition({ minutes: ['owner'] }, { conceptIds: ['posts'] }),
    'access: "minutes" is neither a declared concept nor one of the fixed engine screens (',
  ],
  [
    'publishActions',
    () => normalizePublishActions([{ label: 'Deploy', href: '' }], []),
    'publishActions entry "Deploy" is missing an href',
  ],
  [
    'identity.logoutUrl',
    () =>
      createAuthGuard({
        runtime: {} as CairnRuntime,
        identity: { resolve: async () => ({ ok: false, reason: 'invalid' }), logoutUrl: 'javascript:alert(1)', label: 'SSO' },
      }),
    'cairn: identity.logoutUrl is not a safe redirect target: "javascript:alert(1)"',
  ],
];

describe('declaration refusals', () => {
  it('keeps the words of each declaration refusal', () => {
    for (const [source, run, words] of REFUSALS) {
      expect({ source, opening: refusal(run).slice(0, words.length) }).toEqual({ source, opening: words });
    }
  });
});
