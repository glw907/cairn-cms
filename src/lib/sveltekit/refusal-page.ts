// The branded pages the auth guard serves when it refuses a request: HTTPS required, the CSRF
// token check failed, the site's identity gate confirmed no one, and a confirmed identity that is
// not on the editor roster. One function builds all four through the shared shell in
// static-admin-page.ts, so the pages differ only in their words. condition-response.ts picks the
// page and its status by condition id; see guard.ts for when each is served.
import { escapeHtml } from '../escape.js';
import { renderStaticAdminPage } from './static-admin-page.js';

/**
 * One refusal the guard serves, with the request facts its page shows.
 * @remarks
 * `https` carries the same request rebuilt over https, offered as the one-click recovery link.
 * `identity-unresolved` and `identity-unknown` carry the site's name for its sign-in gate, and
 * `identity-unknown` the confirmed, normalized email, capped at 320 characters before this call.
 * Every value is escaped before interpolation.
 */
export type Refusal =
  | { kind: 'https'; httpsUrl: string }
  | { kind: 'csrf' }
  | { kind: 'identity-unresolved'; label?: string }
  | { kind: 'identity-unknown'; email: string; label?: string };

/**
 * The words and parts of one refusal page. Every field is trusted HTML that `copyFor` has already
 * escaped, except `title`, which the shell escapes, and `cta.href`, which `refusalPage` escapes.
 */
interface RefusalCopy {
  title: string;
  icon: string;
  eyebrow: string;
  heading: string;
  lead: string;
  cta?: { href: string; label: string };
  fixHeading: string;
  fixHtml: string;
  /** Text after the closing fix block; the HTTPS page has always ended on a blank line. */
  tail?: string;
}

const DEFAULT_GATE_LABEL = "your organization's sign-in";

const SVG_OPEN =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
const SHIELD = `${SVG_OPEN}<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`;
const LOCK = `${SVG_OPEN}<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`;
const PEOPLE = `${SVG_OPEN}<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`;
const ARROW = `${SVG_OPEN}<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>`;

function copyFor(refusal: Refusal): RefusalCopy {
  switch (refusal.kind) {
    case 'https':
      return {
        title: 'HTTPS required · Cairn',
        icon: LOCK,
        eyebrow: 'Secure connection required',
        heading: 'This admin needs a secure connection',
        lead: 'You opened this page over http. Sign-in only works over https, so open the secure version to continue.',
        cta: { href: refusal.httpsUrl, label: 'Open over HTTPS' },
        fixHeading: 'If you run this site',
        fixHtml: `<p>Turn on Always Use HTTPS in Cloudflare. It upgrades every request to https before it reaches the site:</p>
    <span class="path">SSL/TLS<span class="arrow">&rsaquo;</span>Edge Certificates<span class="arrow">&rsaquo;</span>Always Use HTTPS</span>
    <p>Keep HSTS on too. The browser then stays on https and sign-in works.</p>`,
        tail: '\n',
      };
    case 'csrf':
      return {
        title: 'Security check · Cairn',
        icon: SHIELD,
        eyebrow: 'Security check',
        heading: "Let's try that again",
        lead: 'Your sign-in form could not be verified. This usually means the page was open across a browser restart, or cookies are blocked for this site.',
        cta: { href: '/admin/login', label: 'Back to sign-in' },
        fixHeading: 'If it keeps happening',
        fixHtml: '<p>Allow cookies for this site, then open the sign-in page fresh and request a new link.</p>',
      };
    case 'identity-unresolved': {
      const label = escapeHtml(refusal.label ?? DEFAULT_GATE_LABEL);
      return {
        title: 'Sign-in required · Cairn',
        icon: SHIELD,
        eyebrow: 'Sign-in gate',
        heading: `This admin needs ${label}`,
        lead: "This request did not carry a confirmed identity from the site's sign-in gate, so cairn could not start a session.",
        fixHeading: 'If it keeps happening',
        fixHtml: `<p>Sign in through ${label} again. If it still fails, ask whoever runs this site to check the gate configuration.</p>`,
      };
    }
    case 'identity-unknown': {
      const label = escapeHtml(refusal.label ?? DEFAULT_GATE_LABEL);
      return {
        title: "You're not on the roster · Cairn",
        icon: PEOPLE,
        eyebrow: 'Not on the roster',
        heading: "You're not on this site's editor roster",
        lead: `${label} confirmed you as <strong>${escapeHtml(refusal.email)}</strong>, but that address is not in cairn's editor roster, so you cannot sign in to the admin.`,
        fixHeading: 'If you should have access',
        fixHtml: '<p>Ask an owner to add your email to the roster through Manage editors.</p>',
      };
    }
  }
}

/** Render the full HTML document for one refusal page. */
export function refusalPage(refusal: Refusal): string {
  const page = copyFor(refusal);
  const cta = page.cta
    ? `  <a class="cta" href="${escapeHtml(page.cta.href)}">\n    ${page.cta.label}\n    ${ARROW}\n  </a>\n\n`
    : '';
  const inner = `
  <span class="eyebrow">
    ${page.icon}
    ${page.eyebrow}
  </span>
  <h1>${page.heading}</h1>
  <p>${page.lead}</p>

${cta}  <div class="fix">
    <h2>${page.fixHeading}</h2>
    ${page.fixHtml}
  </div>${page.tail ?? ''}`;
  return renderStaticAdminPage({ title: page.title, innerHtml: inner });
}
