import { describe, it, expect } from 'vitest';
import {
  condition,
  allConditions,
  type CairnCondition,
} from '../../lib/diagnostics/conditions.js';

const PASS_3_IDS = [
  'config.bindings-missing',
  'config.observability-off',
  'config.site-config-invalid',
  'auth.store-unreachable',
  'github.app-unreachable',
] as const;

describe('condition registry', () => {
  it('resolves each guard condition by id', () => {
    expect(condition('edge.https-not-forced').severity).toBe('blocker');
    expect(condition('auth.csrf-token-invalid').title).toMatch(/csrf/i);
    expect(condition('auth.csrf-token-invalid').logEvent).toBe('guard.refused');
  });

  it('resolves the two email conditions', () => {
    expect(condition('email.sender-not-onboarded').severity).toBe('blocker');
    expect(condition('email.sender-not-onboarded').remediation).toMatch(
      /cf email-sending subdomains create/
    );
    expect(condition('email.sender-not-onboarded').logEvent).toBe('auth.link.send_failed');
    expect(condition('email.send-failed').severity).toBe('blocker');
    expect(condition('email.send-failed').logEvent).toBe('auth.link.send_failed');
  });

  it('throws on an unknown id', () => {
    expect(() => condition('nope.not-real')).toThrow(/unknown cairn condition/);
  });

  it('every entry carries the required human fields', () => {
    const required: (keyof CairnCondition)[] = ['id', 'severity', 'title', 'why', 'remediation'];
    for (const c of allConditions()) {
      for (const key of required) expect(c[key], `${c.id}.${key}`).toBeTruthy();
      expect(c.severity === 'blocker' || c.severity === 'warning').toBe(true);
    }
  });

  it('id matches the registry key for every entry', () => {
    for (const c of allConditions()) expect(condition(c.id)).toBe(c);
  });

  it('resolves the Pass 3 doctor conditions with their severities', () => {
    expect(condition('config.bindings-missing').severity).toBe('blocker');
    expect(condition('config.observability-off').severity).toBe('warning');
    expect(condition('config.site-config-invalid').severity).toBe('blocker');
    expect(condition('auth.store-unreachable').severity).toBe('blocker');
    expect(condition('github.app-unreachable').severity).toBe('blocker');
  });

  it('resolves the public-origin condition (the deliberate post-0.50.0 unfreeze)', () => {
    const c = condition('config.public-origin-invalid');
    expect(c.severity).toBe('blocker');
    expect(c.why).toMatch(/unset/i);
    expect(c.why).toMatch(/url/i);
    expect(c.remediation).toContain('PUBLIC_ORIGIN');
    expect(c.remediation).toMatch(/https/);
    expect(c.docsAnchor).toBe('is-it-working.md#set-the-public-origin');
  });

  it('resolves the admin-mount condition (the doctor mount-shape nudge)', () => {
    const c = condition('admin.mount-incomplete');
    expect(c.severity).toBe('warning');
    expect(c.why).toMatch(/CairnAdminShell/);
    expect(c.why).toMatch(/shellLoad/);
    expect(c.remediation).toMatch(/createCairnAdmin/);
    expect(c.docsAnchor).toBe('is-it-working.md#wire-the-admin-mount');
    expect(c.logEvent).toBeUndefined();
  });

  it('resolves the dependency-floors condition (the lockfile floor gains teeth)', () => {
    const c = condition('config.dependency-floors-unmet');
    expect(c.severity).toBe('blocker');
    expect(c.why).toMatch(/isn't installed, is older than .*, or is a different major version/);
    expect(c.remediation).toMatch(/npm install --save-dev <package>@<range>/);
    expect(c.docsAnchor).toBe('is-it-working.md#meet-the-dependency-floors');
    expect(c.logEvent).toBeUndefined();
  });

  it('resolves the un-migrated auth-store condition (the login POST no longer 500s bare)', () => {
    const c = condition('auth.store-unmigrated');
    expect(c.severity).toBe('blocker');
    expect(c.why).toMatch(/nonce_hash/);
    expect(c.remediation).toMatch(/0004_login_nonce\.sql/);
    expect(c.docsAnchor).toBe('is-it-working.md#provision-the-auth-store');
    expect(c.logEvent).toBeUndefined();
  });

  it('resolves the roles-unmigrated condition as a warning that names the migration', () => {
    const c = condition('auth.store-roles-unmigrated');
    expect(c.severity).toBe('warning');
    expect(c.why).toMatch(/editor\.role/);
    expect(c.remediation).toMatch(/0001_roles\.sql/);
    expect(c.remediation).toMatch(/four columns/);
    expect(c.docsAnchor).toBe('is-it-working.md#provision-the-auth-store');
    expect(c.logEvent).toBeUndefined();
  });

  it('pins the registry at thirty-two entries', () => {
    // Sixteen through the admin.mount-incomplete addition, plus auth.unknown-role and
    // auth.email-not-normalized for the extensible-roles doctor checks, plus
    // auth.role-wiring-missing for the double-wiring doctor check, plus
    // config.no-referrer-blanket for the blanket no-referrer doctor check, minus the retired
    // edge.hsts-off, plus config.tidy-key-missing (its own condition id, no longer borrowing
    // config.bindings-missing), plus auth.store-unmigrated for the missing-0004 login fault the
    // store now names, plus auth.identity-unresolved and auth.identity-unknown for the identity
    // seam, minus the retired skill-freshness condition (its install moved to cairn guidance,
    // which carries no condition of its own), plus config.media-bucket-missing (its own condition
    // id, no longer borrowing config.bindings-missing, so the media-bucket check can print its
    // own remediation), minus auth.csrf-origin-mismatch and config.csrf-disable-missing (the
    // framework's own Origin check now covers every route, so neither has a cairn-side failure
    // to name), plus config.csrf-trusted-origins-wildcard for the doctor's trustedOrigins check,
    // plus auth.store-roles-unmigrated for the role write a pre-0001 AUTH_DB refuses,
    // plus config.migrations-missing for a migrate folder that lacks a package migration.
    // minus config.tidy-key-missing and admin.login-probe-failed, retired with the tidy-key
    // probe and the live login probe (their docs anchors stay in shipped-anchors.json).
    // plus the eight conditions a typed throw names: a site declaration, the content manifest,
    // the content entries, cairn audit, a GitHub request, the Tidy SDK, a cut-off Tidy reply,
    // and an unaudited admin action.
    // plus config.vite-config-missing and config.manifest-plugin-missing, the two failures of the
    // site loader the doctor and cairn manifest read a site through.
    // plus config.cloudflare-config-unreadable, the failure of the Cloudflare config reader.
    // plus config.site-record-invalid for the doctor's check of the record against the config.
    // plus site.index-unreadable, the failure of the stock index reader the site commands share.
    // plus the five refusals of cairn take-over: an unknown page, one taken over already, an import
    // no export publishes, an edited shell, and a file at the copy's path.
    // plus the two refusals of cairn give-back: an edited copy, and a page not taken over.
    // plus the four failures of cairn update: a tree that isn't clean, a failed install, two packages
    // at different versions, and a failed check.
    // plus site.view-dropped, an update to a version that dropped a taken-over view or part.
    // plus setup.folder-not-empty, a folder that holds something setup doesn't expect.
    // plus the three failures of setup's runner: saved inputs that can't be read, an input it can't use,
    // and a failed step.
    // plus the sixteen refusals and failures of a setup run that reaches Cloudflare and GitHub.
    // Grow this count only with a registry change.
    expect(allConditions()).toHaveLength(69);
  });

  it('resolves the eight conditions a typed throw names, each with a checklist anchor', () => {
    const anchors: Record<string, string> = {
      'config.declaration-invalid': 'fix-what-the-error-message-names',
      'content.manifest-invalid': 'fix-what-the-error-message-names',
      'content.entries-invalid': 'fix-what-the-error-message-names',
      'audit.cannot-run': 'fix-what-the-error-message-names',
      'github.request-failed': 'install-the-github-app',
      'tidy.sdk-missing': 'fix-what-the-error-message-names',
      'tidy.reply-truncated': 'fix-what-the-error-message-names',
      'admin.action-unaudited': 'fix-what-the-error-message-names',
    };
    for (const [id, anchor] of Object.entries(anchors)) {
      expect(condition(id).docsAnchor, id).toBe(`is-it-working.md#${anchor}`);
    }
    expect(condition('content.manifest-invalid').remediation).toMatch(/npx cairn manifest/);
    expect(condition('github.request-failed').remediation).toMatch(/GitHub App's install/);
    expect(condition('tidy.sdk-missing').remediation).toMatch(/npm install @anthropic-ai\/sdk/);
  });

  it('resolves the trusted-origins condition with its exposure text and anchor', () => {
    const c = condition('config.csrf-trusted-origins-wildcard');
    expect(c.severity).toBe('warning');
    expect(c.title).toBe("Trusted origins bypass SvelteKit's origin check");
    expect(c.why).toMatch(/"\*"/);
    expect(c.why).toMatch(/"null"/);
    expect(c.why).toMatch(/every route/);
    expect(c.why).toMatch(/double-submit token/);
    expect(c.why).toMatch(/sibling subdomain/);
    expect(c.remediation).toMatch(/csrf\.trustedOrigins/);
    expect(c.docsAnchor).toBe('is-it-working.md#keep-sveltekits-origin-check-on');
    expect(c.logEvent).toBeUndefined();
  });

  it('no longer registers the three retired CSRF conditions', () => {
    const ids = allConditions().map((c) => c.id);
    for (const id of [
      'config.csrf-disable-missing',
      'auth.csrf-origin-mismatch',
      'config.csrf-disable',
    ]) {
      expect(ids, id).not.toContain(id);
    }
  });

  it('resolves the media-bucket condition (its own id, no longer borrowing config.bindings-missing)', () => {
    const c = condition('config.media-bucket-missing');
    expect(c.severity).toBe('warning');
    expect(c.why).toMatch(/media bucket/i);
    expect(c.remediation).toMatch(/bindings\.r2/);
    expect(c.docsAnchor).toBe('is-it-working.md#declare-the-media-bucket-binding');
    expect(c.logEvent).toBeUndefined();
  });

  it('resolves the vocabulary and email-normalization conditions (extensible roles)', () => {
    const unknownRole = condition('auth.unknown-role');
    expect(unknownRole.severity).toBe('warning');
    expect(unknownRole.why).toMatch(/vocabulary/i);
    expect(unknownRole.logEvent).toBe('auth.role.unknown');
    expect(unknownRole.docsAnchor).toBe('is-it-working.md#provision-the-auth-store');

    const badEmail = condition('auth.email-not-normalized');
    expect(badEmail.severity).toBe('warning');
    expect(badEmail.why).toMatch(/trimmed and lowercase/i);
    expect(badEmail.logEvent).toBeUndefined();
    expect(badEmail.docsAnchor).toBe('is-it-working.md#provision-the-auth-store');
  });

  it('resolves the role-wiring condition (the double-wiring doctor check)', () => {
    const c = condition('auth.role-wiring-missing');
    expect(c.severity).toBe('warning');
    expect(c.why).toMatch(/createAuthGuard/);
    expect(c.why).toMatch(/TypeError/);
    expect(c.why).not.toMatch(/falls back/i);
    expect(c.remediation).toMatch(/createAuthGuard\(\{ runtime \}\)/);
    expect(c.docsAnchor).toBe('is-it-working.md#provision-the-auth-store');
    expect(c.logEvent).toBe('auth.role.unknown');
  });

  it('resolves the no-referrer-blanket condition (the doctor no-referrer trap check)', () => {
    const c = condition('config.no-referrer-blanket');
    expect(c.severity).toBe('warning');
    expect(c.why).toMatch(/Origin: null/);
    expect(c.why).toMatch(/forms 403/);
    expect(c.why).toMatch(/%sveltekit\.head%/);
    expect(c.remediation).toMatch(/strict-origin-when-cross-origin/);
    expect(c.remediation).not.toMatch(/safe only/);
    expect(c.docsAnchor).toBe('is-it-working.md#scope-a-site-wide-no-referrer-policy');
    expect(c.logEvent).toBeUndefined();
  });

  it('carries no logEvent on the config entries', () => {
    // These conditions surface at deploy or doctor time, not through a runtime log record.
    for (const id of [
      'config.bindings-missing',
      'config.observability-off',
      'config.csrf-trusted-origins-wildcard',
      'config.site-config-invalid',
      'config.public-origin-invalid',
      'config.dependency-floors-unmet',
      'config.no-referrer-blanket',
    ]) {
      expect(condition(id).logEvent, id).toBeUndefined();
    }
  });

  it('correlates github.app-unreachable with the github.unreachable log event', () => {
    expect(condition('github.app-unreachable').logEvent).toBe('github.unreachable');
  });

  it('includes every Pass 3 id in allConditions()', () => {
    const ids = allConditions().map((c) => c.id);
    for (const id of PASS_3_IDS) expect(ids).toContain(id);
  });

  it('rejects mutating a field on a registry entry (frozen entries)', () => {
    expect(() => {
      condition('edge.https-not-forced').title = 'changed';
    }).toThrow(TypeError);
  });
});
