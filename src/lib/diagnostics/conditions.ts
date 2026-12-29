// The cairn condition registry: one entry per known environment or operational failure mode. It is
// the shared identity the readiness checklist, the cairn CLI, and the runtime renderer all draw
// from, so the three surfaces agree (the 1:1:1). Internal: exported from no public package subpath,
// so the shape stays free to grow, the same stance as src/lib/log/. Renaming an id is a breaking
// change to the observable contract.
import type { CairnLogEvent } from '../log/events.js';

type ConditionSeverity = 'blocker' | 'warning';

export interface CairnCondition {
  /** Stable, greppable id, e.g. 'edge.https-not-forced'. */
  id: string;
  severity: ConditionSeverity;
  /** Short human label. */
  title: string;
  /** One or two sentences on why the condition bites. */
  why: string;
  /** The fix, often a command. */
  remediation: string;
  /**
   * The condition's section in the readiness checklist, written as
   * 'is-it-working.md#<heading-slug>' so a doc can link it relative to docs/admin/.
   * The check:readiness gate parses the part after '#' and asserts the heading exists; two
   * conditions may share a section. Every entry carries one unless the gate's allowlist
   * excuses it.
   */
  docsAnchor?: string;
  /** The log vocabulary event this condition correlates with, if any. */
  logEvent?: CairnLogEvent;
}

// Resolve entries through condition(); the map is frozen below.
const REGISTRY: Record<string, CairnCondition> = {
  'edge.https-not-forced': {
    id: 'edge.https-not-forced',
    severity: 'blocker',
    title: 'Always Use HTTPS is off',
    why: 'The JS-free admin sign-in posts a form, and cairn refuses to serve the admin over plain http outside localhost: its guard answers with a help page. So an admin reached over http cannot sign in.',
    remediation: 'Turn on Always Use HTTPS for the zone under SSL/TLS, Edge Certificates, and keep HSTS on.',
    docsAnchor: 'is-it-working.md#force-https-at-the-edge',
    logEvent: 'guard.refused',
  },
  'auth.csrf-token-invalid': {
    id: 'auth.csrf-token-invalid',
    severity: 'blocker',
    title: 'Admin CSRF token check failed',
    why: 'An admin form POST carried no valid __Host-cairn_csrf double-submit token, usually a stale tab or blocked cookies.',
    remediation: 'Open the sign-in page fresh, allow cookies for the site, and request a new link.',
    docsAnchor: 'is-it-working.md#admin-csrf-token-rejected',
    logEvent: 'guard.refused',
  },
  'email.sender-not-onboarded': {
    id: 'email.sender-not-onboarded',
    severity: 'blocker',
    title: 'Email sending domain is not onboarded',
    why: 'The from-address domain has no enabled Cloudflare sending subdomain, so env.EMAIL.send has no aligned sender and the magic-link send throws E_SENDER_NOT_VERIFIED. No editor can sign in.',
    remediation: 'Onboard the sending domain with `npx cf email-sending subdomains create --zone <zone> --name <domain>`, where <zone> is the Cloudflare zone that holds the domain. The domain must match email.from.',
    docsAnchor: 'is-it-working.md#onboard-the-sending-domain',
    logEvent: 'auth.link.send_failed',
  },
  'email.send-failed': {
    id: 'email.send-failed',
    severity: 'blocker',
    title: 'Magic-link email send failed',
    why: 'The magic-link send threw for a reason other than a missing sender onboarding (a delivery error or a binding misconfiguration), so the editor never received a link.',
    remediation: 'Read the auth.link.send_failed log record (the code and error fields) in Workers Logs, and check the EMAIL binding and the sender configuration.',
    docsAnchor: 'is-it-working.md#onboard-the-sending-domain',
    logEvent: 'auth.link.send_failed',
  },
  'config.bindings-missing': {
    id: 'config.bindings-missing',
    severity: 'blocker',
    title: 'Worker bindings are missing',
    why: 'cloudflare.config.ts declares no bindings.sendEmail binding named EMAIL or no bindings.d1 binding named AUTH_DB, so the magic-link send or the session store has nothing to call and no editor can sign in.',
    remediation: 'Declare EMAIL as a bindings.sendEmail binding and AUTH_DB as a bindings.d1 binding under worker.env in cloudflare.config.ts, then re-deploy.',
    docsAnchor: 'is-it-working.md#deploy-the-worker-with-its-bindings',
  },
  'config.media-bucket-missing': {
    id: 'config.media-bucket-missing',
    severity: 'warning',
    title: 'Media bucket binding is missing',
    why: 'The adapter declares a media bucket binding, but cloudflare.config.ts declares no matching bindings.r2 binding, so uploaded media has no bucket to write to. A site with no media assets configured never raises this.',
    remediation: 'Declare a bindings.r2 binding under worker.env in cloudflare.config.ts, named as the adapter configures its bucketBinding, then re-deploy.',
    docsAnchor: 'is-it-working.md#declare-the-media-bucket-binding',
  },
  'config.migrations-missing': {
    id: 'config.migrations-missing',
    severity: 'warning',
    title: 'Auth store migrations are missing from the migrate folder',
    why: "The folder the site's migrate scripts apply lacks a migration the installed package ships and the auth store needs, so `npm run migrate:remote` never applies it. A missing 0004_login_nonce.sql, for one, fails every sign-in. A file in the folder can still be unapplied, and `npx cf d1 migrations list` names what the database lacks.",
    remediation:
      "Point the --dir of the migrate and migrate:remote scripts in package.json at node_modules/@glw907/cairn-cms/migrations when the site's folder holds only the package's files under their shipped names, and run `npx cf d1 migrations list <auth-db-id> --dir node_modules/@glw907/cairn-cms/migrations` first: the switch applies every package migration the database lacks, and 0001_roles.sql rebuilds the editor table with the engine's four columns, so carry any added column across by hand. Then run `npm run migrate:remote`. A site that keeps its own migrations in that folder copies each listed file into it instead.",
    docsAnchor: 'is-it-working.md#provision-the-auth-store',
  },
  'config.observability-off': {
    id: 'config.observability-off',
    severity: 'warning',
    title: 'Workers Logs has no sink',
    why: 'observability.enabled is not true in cloudflare.config.ts, so the structured log records go nowhere and a runtime failure leaves nothing to read.',
    remediation: 'Set worker.observability.enabled to true in cloudflare.config.ts, then re-deploy.',
    docsAnchor: 'is-it-working.md#turn-on-observability',
  },
  'config.csrf-trusted-origins-wildcard': {
    id: 'config.csrf-trusted-origins-wildcard',
    severity: 'warning',
    title: "Trusted origins bypass SvelteKit's origin check",
    why: "A csrf.trustedOrigins entry of \"*\" turns off SvelteKit's Origin check on every route, and an entry of \"null\" admits every POST from an opaque origin, which any attacker can produce from a sandboxed iframe. cairn's admin keeps its double-submit token, but the site's forms have no Origin check at all. SameSite=Lax stops a cross-site post but not one from a sibling subdomain.",
    remediation: "Remove the \"*\" and \"null\" entries from csrf.trustedOrigins in the Vite config. List only the exact origins that must post to the site, since each one also widens SvelteKit's check on /admin.",
    docsAnchor: 'is-it-working.md#keep-sveltekits-origin-check-on',
  },
  'config.vite-config-missing': {
    id: 'config.vite-config-missing',
    severity: 'blocker',
    title: 'Vite config is missing',
    why: "cairn finds the site's adapter through the Vite config the site builds with. The folder the command ran in holds no Vite config, so the command has nothing to load.",
    remediation: "Run the command in the folder that holds the site's package.json and its Vite config.",
    docsAnchor: 'is-it-working.md#fix-what-the-error-message-names',
  },
  'config.manifest-plugin-missing': {
    id: 'config.manifest-plugin-missing',
    severity: 'blocker',
    title: 'The Vite config has no cairnManifest() plugin',
    why: "cairn finds the site's adapter through the options of the cairnManifest() plugin in the Vite config. Without the plugin, a command can't find the adapter, and the build doesn't check the content manifest.",
    remediation: "Import `cairnManifest` from `@glw907/cairn-cms/vite` and add `cairnManifest({ configModule: '/src/site/cairn.config.ts' })` to the plugins in the Vite config, with `configModule` set to the module that exports the site's `cairn` adapter.",
    docsAnchor: 'is-it-working.md#fix-what-the-error-message-names',
  },
  'config.cloudflare-config-unreadable': {
    id: 'config.cloudflare-config-unreadable',
    severity: 'blocker',
    title: "The site's Cloudflare config can't be read",
    why: "cairn reads the site's bindings from cloudflare.config.ts through the loader that comes with cf. The file is missing, cf isn't installed in the site, or the config fails to load or validate.",
    remediation: "Run the command in the folder that holds cloudflare.config.ts, run `npm install` there so cf is installed, and fix what the message names in the config.",
    docsAnchor: 'is-it-working.md#fix-what-the-error-message-names',
  },
  'config.public-origin-invalid': {
    id: 'config.public-origin-invalid',
    severity: 'blocker',
    title: 'PUBLIC_ORIGIN is missing or invalid',
    why: 'PUBLIC_ORIGIN is unset, does not parse as a URL, or uses http on a non-local host. The magic-link confirmation links and the absolute feed URLs derive from it, config-only so a forged Host header cannot redirect a link, and sign-in cannot mint a usable link without it.',
    remediation: "Set PUBLIC_ORIGIN to the site's canonical https origin as a bindings.text binding under worker.env in cloudflare.config.ts, then re-deploy; http passes only on localhost or 127.0.0.1.",
    docsAnchor: 'is-it-working.md#set-the-public-origin',
  },
  'config.site-record-invalid': {
    id: 'config.site-record-invalid',
    severity: 'blocker',
    title: 'Site record does not match the Cloudflare config',
    why: "cairn-site.json is missing or breaks its schema, or cloudflare.config.ts and the package.json migrate scripts disagree with what setup writes from it: a binding cairn reads is missing or of the wrong kind, PUBLIC_ORIGIN differs from deploy.publicOrigin, or AUTH_DB migrates from a folder outside the site. The site can't build, sign in, or send a usable sign-in link until they agree.",
    remediation: 'Fix what the detail names: correct cairn-site.json against its schema, declare each named binding in cloudflare.config.ts with the kind the detail gives, set PUBLIC_ORIGIN to deploy.publicOrigin or a local address, and point the migrate scripts at a folder inside the site. Then re-deploy.',
    docsAnchor: 'is-it-working.md#validate-the-site-record',
  },
  'config.site-config-invalid': {
    id: 'config.site-config-invalid',
    severity: 'blocker',
    title: 'Site config does not validate',
    why: 'site.config.yaml fails to parse or fails the URL-policy validation, so the build and the admin cannot resolve the content concepts.',
    remediation: 'Correct site.config.yaml; the parse or validation error names the failing field or URL-policy rule.',
    docsAnchor: 'is-it-working.md#validate-the-site-config',
  },
  'config.dependency-floors-unmet': {
    id: 'config.dependency-floors-unmet',
    severity: 'blocker',
    title: 'A framework dependency sits below the engine floor',
    why: 'The lockfile resolves svelte or @sveltejs/kit below the range the engine declares as a peer. Consumer sites compile the shipped .svelte sources, so a below-floor compiler bites silently at build time; the svelte floor is ^5.56.10, the version cairn develops and tests against, and it sits above the 5.56.1 release that miscompiles parenthesized boolean groupings.',
    remediation: "Raise the devDependency range in the site's package.json to the engine peer range and reinstall so the lockfile re-resolves, for example `npm install --save-dev svelte@^5.56.10`.",
    docsAnchor: 'is-it-working.md#meet-the-dependency-floors',
  },
  'ai.posture-not-effective': {
    id: 'ai.posture-not-effective',
    severity: 'warning',
    title: 'The stated AI posture is not the served one',
    why: 'The adapter declares an aiPosture, but the robots.txt the origin actually serves carries nothing consistent with it, so the stance crawlers read is not the stance the site states.',
    remediation: "Check that the site's robots.txt route passes aiPosture to buildRobotsResponse and that the build carrying it deployed. If the served file is not the one cairn emits, something ahead of the origin is writing it, which a zone's managed robots.txt does by prepending; this check cannot see which. Look at the zone's robots.txt and AI Crawl Control settings in the Cloudflare dashboard.",
    docsAnchor: 'is-it-working.md#make-the-stated-ai-posture-effective',
  },
  'auth.store-unreachable': {
    id: 'auth.store-unreachable',
    severity: 'blocker',
    title: 'Auth store is unreachable',
    why: 'The AUTH_DB D1 database is missing, lacks the auth schema, or holds no owner row, so no magic-link token can be minted and nobody can sign in.',
    remediation: "Create the database, apply the auth schema with `npm run migrate:remote`, which applies the folder its --dir names (the package's folder, node_modules/@glw907/cairn-cms/migrations, by default), seed the owner row, and check the id of the AUTH_DB binding in cloudflare.config.ts.",
    docsAnchor: 'is-it-working.md#provision-the-auth-store',
  },
  'auth.store-unmigrated': {
    id: 'auth.store-unmigrated',
    severity: 'blocker',
    title: 'Auth store is missing a login migration',
    why: 'Every sign-in writes and reads magic_token.nonce_hash, the column that binds a magic link to the browser that asked for it, so an AUTH_DB without migrations/0004_login_nonce.sql answers each login with a bare D1 "no such column" fault and nobody can sign in.',
    remediation:
      "Run `npm run migrate:remote`. When its --dir names node_modules/@glw907/cairn-cms/migrations, 0004_login_nonce.sql is already there; a site that keeps its own copies adds the file to the folder its --dir names first.",
    docsAnchor: 'is-it-working.md#provision-the-auth-store',
  },
  'auth.store-roles-unmigrated': {
    id: 'auth.store-roles-unmigrated',
    severity: 'warning',
    title: 'Auth store still restricts roles to owner and editor',
    why: "An AUTH_DB without migrations/0001_roles.sql keeps the original CHECK on editor.role, so adding an editor or changing a role to any name beyond owner and editor fails with a bare D1 constraint fault. Sign-in and publishing still work; only a write that names a custom role is refused.",
    remediation:
      "Run `npm run migrate:remote`. When its --dir names node_modules/@glw907/cairn-cms/migrations, 0001_roles.sql is already there; a site that keeps its own copies adds the file to the folder its --dir names first. The migration rebuilds the editor table with the engine's four columns only, so a site that added a column to editor carries it across by hand.",
    docsAnchor: 'is-it-working.md#provision-the-auth-store',
  },
  'auth.unknown-role': {
    id: 'auth.unknown-role',
    severity: 'warning',
    title: 'Editor row uses an undeclared role',
    why: "An editor row's role is not a key in the site's declared vocabulary (a pruned config or a hand-edited row), so that session resolves to none capability: it can sign in but the guard refuses every content and admin-mutation route.",
    remediation: 'Either restore the role to the vocabulary, or set the row to a declared role name through the manage-editors screen.',
    docsAnchor: 'is-it-working.md#provision-the-auth-store',
    logEvent: 'auth.role.unknown',
  },
  'auth.role-wiring-missing': {
    id: 'auth.role-wiring-missing',
    severity: 'warning',
    title: 'Guard is missing the declared role vocabulary',
    why: "The adapter declares custom roles with defineRoles, but createAuthGuard in src/hooks.server.ts was not passed { runtime }. The guard reads the site's roles from the runtime, and this engine raises a TypeError on a missing runtime, so the guard cannot read the roles and the site fails at startup. This is the second half of a two-part wiring the auth.unknown-role check cannot see, since the editor rows still match the declared vocabulary.",
    remediation: 'Pass the runtime to the guard in src/hooks.server.ts: createAuthGuard({ runtime }), which reads the declared roles from the runtime composeRuntime returned.',
    docsAnchor: 'is-it-working.md#provision-the-auth-store',
    logEvent: 'auth.role.unknown',
  },
  'config.no-referrer-blanket': {
    id: 'config.no-referrer-blanket',
    severity: 'warning',
    title: 'Site-wide Referrer-Policy: no-referrer',
    why: "A site-wide Referrer-Policy: no-referrer header strips the Origin from every same-origin top-level form POST under the Fetch spec, so it arrives as Origin: null. SvelteKit's origin check refuses a null Origin, so the site's forms 403 even though the visitor never left the site. cairn's admin documents pin a referrer policy with a header and a meta tag, so the admin keeps working unless a site meta placed after %sveltekit.head% overrides it; the trap is a site shipping no-referrer as its site-wide default.",
    remediation: "Serve strict-origin-when-cross-origin (or same-origin) as the site's default Referrer-Policy. Either one carries a real Origin on a same-origin POST, which SvelteKit's origin check needs.",
    docsAnchor: 'is-it-working.md#scope-a-site-wide-no-referrer-policy',
  },
  'auth.email-not-normalized': {
    id: 'auth.email-not-normalized',
    severity: 'warning',
    title: 'Editor email is not trimmed and lowercase',
    why: 'An editor row carries an email that is not trimmed and lowercase, breaking the invariant the auth store, the allowlist lookup, and a consumer\'s domain tables all rely on as a join key. This usually comes from a manual D1 insert.',
    remediation: 'Update the row so its email is trimmed and lowercase, matching what every write path (magic-link request, manage-editors) already normalizes to.',
    docsAnchor: 'is-it-working.md#provision-the-auth-store',
  },
  'github.app-unreachable': {
    id: 'github.app-unreachable',
    severity: 'blocker',
    title: 'GitHub App is unreachable',
    why: 'The App key fails to parse, the App fails to authenticate, the installation token fails to mint, or the repository refuses a read, so saves and publishes cannot commit.',
    remediation: "Confirm the App's installation covers the repository, the App holds Contents read and write, and the adapter's repo matches the repository's current name. Then check the GITHUB_APP_PRIVATE_KEY_B64 secret and the adapter's appId and installationId against the App settings.",
    docsAnchor: 'is-it-working.md#install-the-github-app',
    logEvent: 'github.unreachable',
  },
  'admin.mount-incomplete': {
    id: 'admin.mount-incomplete',
    severity: 'warning',
    title: 'Custom /admin mount looks incomplete',
    why: "The four-file /admin mount (the shared +layout that renders CairnAdminShell and calls the composer's shellLoad, and the [...path] catch-all that renders CairnAdmin) appears not fully wired, so a custom admin screen or the shared chrome may not render. This is a best-effort text heuristic, so an unconventionally-wired site can trip it without being broken.",
    remediation:
      'Mount the shared /admin/+layout that renders CairnAdminShell and calls createCairnAdmin({ runtime }).shellLoad, and the /admin/[...path] catch-all that renders CairnAdmin.',
    docsAnchor: 'is-it-working.md#wire-the-admin-mount',
  },
  'auth.identity-unresolved': {
    id: 'auth.identity-unresolved',
    severity: 'blocker',
    title: 'Sign-in gate did not confirm who you are',
    why: "The site's identity gate refused this request, or threw while resolving it, so cairn never learned who you are and cannot start a session.",
    remediation: 'Sign in through the gate again. If this keeps happening, ask whoever runs the site to check the gate configuration and the guard logs.',
    docsAnchor: 'is-it-working.md#sign-in-gate-refused-the-request',
    logEvent: 'guard.refused',
  },
  'auth.identity-unknown': {
    id: 'auth.identity-unknown',
    severity: 'warning',
    title: "You're not on this site's editor roster",
    why: "The site's identity gate confirmed who you are, but your email is not in cairn's editor roster, so you cannot sign in to the admin.",
    remediation: 'Ask an owner to add your email to the roster through Manage editors.',
    docsAnchor: 'is-it-working.md#youre-not-on-this-sites-editor-roster',
    logEvent: 'auth.identity.unknown',
  },
  'config.declaration-invalid': {
    id: 'config.declaration-invalid',
    severity: 'blocker',
    title: 'A site declaration is invalid',
    why: "A declaration in the site's code, such as a field, a role, or an access rule, fails cairn's validation. The site fails wherever it uses the declaration, usually when it builds or starts.",
    remediation: "Correct the declaration in the site's code, then build again.",
    docsAnchor: 'is-it-working.md#fix-what-the-error-message-names',
  },
  'content.manifest-invalid': {
    id: 'content.manifest-invalid',
    severity: 'blocker',
    title: 'The content manifest is stale or malformed',
    why: "The committed content manifest doesn't match the site's content, doesn't parse, or carries a version this engine can't read. The build stops. A manifest that doesn't parse or carries an unknown version also stops the admin from listing or opening entries.",
    remediation: "Run `npx cairn manifest` and commit the files it writes. Don't edit the manifest by hand.",
    docsAnchor: 'is-it-working.md#fix-what-the-error-message-names',
  },
  'content.entries-invalid': {
    id: 'content.entries-invalid',
    severity: 'blocker',
    title: 'A content entry is invalid',
    why: 'Part of an entry is invalid: its fields, a link, a reference, an include, a media reference, or its permalink. The build stops before it publishes a broken page.',
    remediation: 'Fix each entry the message names, then build again.',
    docsAnchor: 'is-it-working.md#fix-what-the-error-message-names',
  },
  'audit.cannot-run': {
    id: 'audit.cannot-run',
    severity: 'warning',
    title: "cairn audit can't run",
    why: "The audit stops before it finishes. One of its inputs is missing or invalid: its config, its flags, a file it should audit, the built admin style sheet, or a package it needs.",
    remediation: 'Fix what the message names, then run cairn audit again.',
    docsAnchor: 'is-it-working.md#fix-what-the-error-message-names',
  },
  'github.request-failed': {
    id: 'github.request-failed',
    severity: 'blocker',
    title: 'GitHub refused a request',
    why: 'GitHub answered a read or a commit with an error status, or cut a listing short, so the save, publish, or read that asked for it failed.',
    remediation:
      "If this keeps happening, check the GitHub App's install on the repo, then GitHub's status page. A 403 or 429 can be a rate limit.",
    docsAnchor: 'is-it-working.md#install-the-github-app',
  },
  'tidy.sdk-missing': {
    id: 'tidy.sdk-missing',
    severity: 'warning',
    title: "The Anthropic SDK package isn't installed",
    why: 'The default Tidy client needs the @anthropic-ai/sdk package. Without it, the client refuses every request and shows the editor the install command.',
    remediation: 'Run `npm install @anthropic-ai/sdk` in the site, then deploy again.',
    docsAnchor: 'is-it-working.md#fix-what-the-error-message-names',
  },
  'tidy.reply-truncated': {
    id: 'tidy.reply-truncated',
    severity: 'warning',
    title: 'A Tidy reply was cut off',
    why: "A reply from cairn's default Tidy client hit the length limit for Tidy, so the reply is a partial document. The engine discards it instead of offering it as a correction. The editor sees a note that the text is too long to tidy at once.",
    remediation: 'Select a shorter passage and tidy that instead.',
    docsAnchor: 'is-it-working.md#fix-what-the-error-message-names',
  },
  'admin.action-unaudited': {
    id: 'admin.action-unaudited',
    severity: 'warning',
    title: 'A custom admin action wrote no audit record',
    why: 'An action on a custom admin screen succeeded without calling ctx.audit, so whatever it changed has no audit record. In development cairn raises an error after the action runs. In production cairn logs admin.action.unaudited and keeps the change.',
    remediation: "In the action's handler, call `ctx.audit` on every success path before the handler returns.",
    docsAnchor: 'is-it-working.md#fix-what-the-error-message-names',
    logEvent: 'admin.action.unaudited',
  },
  'site.index-unreadable': {
    id: 'site.index-unreadable',
    severity: 'blocker',
    title: "The site's stock index can't be read",
    why: ".cairn-stock/index.json records what cairn last wrote into the site and which pages and parts the site took over. The file can't be read, isn't valid JSON, or doesn't match its schema. Otherwise, it records a page or part the site's theme doesn't offer, or the wrong path for a copy or its saved stock text. In each case, cairn can't rely on what the index says. The command stops before it reads or writes a page.",
    remediation: "Restore the folder from your last commit with `git restore --source=HEAD --staged --worktree .cairn-stock`, then run the command again. If the same error comes back, that commit holds the same index, so restore from an earlier one. If no commit holds the folder, delete .cairn-stock/index.json instead: cairn then treats each file that differs from what it writes as edited, and never overwrites it. Don't edit the index by hand.",
    docsAnchor: 'is-it-working.md#fix-what-the-error-message-names',
  },
  'site.unknown-page': {
    id: 'site.unknown-page',
    severity: 'blocker',
    title: "The site's theme has no page or part by that name",
    why: "The name typed after the command isn't a page or part the site's theme offers. Names are case-sensitive, so home doesn't match Home. The command stops before it writes anything.",
    remediation: 'Run the command again with a name the theme offers. `npx cairn pages` lists them.',
    docsAnchor: 'is-it-working.md#fix-what-the-error-message-names',
  },
  'site.page-taken-over': {
    id: 'site.page-taken-over',
    severity: 'blocker',
    title: 'The page or part is already taken over',
    why: "The stock index already records a copy of the page or part named in the cairn take-over command. Copying it again would replace the site's copy, so the command stops before it writes anything.",
    remediation: "Edit that copy. If it's gone, restore it from the site's Git history.",
    docsAnchor: 'is-it-working.md#fix-what-the-error-message-names',
  },
  'site.import-unpublished': {
    id: 'site.import-unpublished',
    severity: 'blocker',
    title: "A page's import has no published path",
    why: "cairn reads a page or part from the installed package and points each import of a cairn file at a path the package publishes. One import names a file with no published path, so a copy couldn't build. The command stops before it writes anything.",
    remediation: 'The fault is in the installed cairn release, not in the site. Report it at https://github.com/glw907/cairn-cms/issues, and include this message.',
    docsAnchor: 'is-it-working.md#fix-what-the-error-message-names',
  },
  'site.shell-edited': {
    id: 'site.shell-edited',
    severity: 'blocker',
    title: 'A file cairn would rewrite or delete was edited or is missing',
    why: "A command needs to rewrite or delete a shell or generated file that doesn't hold the text cairn expects there, or to rewrite one that is missing. Continuing could lose an edit, so the command stops before it writes anything.",
    remediation: "Restore each file to the text cairn last wrote, or to the installed version's text if .cairn-stock/index.json doesn't list the file, then run the command again. If you committed that text, the site's Git history holds it. If you still need an edit, make it again after the command finishes. If the message says that giving a page or part back would delete the files, restoring them lets the command delete them, so first save any edit you need somewhere else. To keep the route instead, remove the import of the copy from every file in it, then run the command again.",
    docsAnchor: 'is-it-working.md#fix-what-the-error-message-names',
  },
  'site.path-taken': {
    id: 'site.path-taken',
    severity: 'blocker',
    title: "A file already sits at the copy's path",
    why: "cairn take-over copies a page or part to src/theme/, and a file that the stock index doesn't record as the site's copy already has that name. The command stops before it writes anything.",
    remediation: 'Move or rename the existing file, update whatever imports it, then run the command again.',
    docsAnchor: 'is-it-working.md#fix-what-the-error-message-names',
  },
  'site.copy-edited': {
    id: 'site.copy-edited',
    severity: 'blocker',
    title: 'The copy of the page or part was edited',
    why: "cairn give-back deletes the site's copy of a page or part. The copy differs from the stock text saved under .cairn-stock/ when the site took it over, formatting included, or that saved text is gone. Deleting it could lose an edit, so the command stops before it writes anything.",
    remediation: "To keep your edits, leave the copy as it is. To delete them, run the command again with --force. Git can bring back only the edits you committed.",
    docsAnchor: 'is-it-working.md#fix-what-the-error-message-names',
  },
  'site.page-not-taken-over': {
    id: 'site.page-not-taken-over',
    severity: 'blocker',
    title: "The page or part isn't taken over",
    why: "The command names a page or part that the stock index records no copy of, so there's no copy to work on. The command stops before it writes anything.",
    remediation: 'Run `npx cairn pages` to see which pages and parts the site took over.',
    docsAnchor: 'is-it-working.md#fix-what-the-error-message-names',
  },
  'site.tree-not-clean': {
    id: 'site.tree-not-clean',
    severity: 'blocker',
    title: "The site's Git working tree isn't clean",
    why: "cairn update starts from a Git working tree with no uncommitted change, so that after a failure it can confirm with git status that every file is back. An untracked file counts as a change, and an ignored file doesn't. The command also stops when Git can't read the folder. It stops before it installs or writes anything.",
    remediation: "Commit or discard each change that `git status` lists, then run the command again. If Git can't read the folder, fix the error it printed first. The site must be in a Git repository.",
    docsAnchor: 'is-it-working.md#fix-what-the-error-message-names',
  },
  'site.update-install-failed': {
    id: 'site.update-install-failed',
    severity: 'blocker',
    title: "npm couldn't install the version",
    why: "cairn update asks npm to install cairn's two packages, the engine and its dev package, at the version or npm tag given, latest by default. The value given isn't a version or tag, the version doesn't exist, or npm failed. If npm had started, the command restores the site's files and the version it started with.",
    remediation: "If the version is wrong, run `npm view @glw907/cairn-cms versions` to list the published ones. If npm reported another error, fix that. Then run the command again.",
    docsAnchor: 'is-it-working.md#fix-what-the-error-message-names',
  },
  'site.update-versions-differ': {
    id: 'site.update-versions-differ',
    severity: 'blocker',
    title: "The two cairn packages resolved to different versions",
    why: "A site runs cairn's two packages, the engine and its dev package, at one version. The npm tag or version range given points the two at different versions, which can happen while a release is being published. When the versions differ, the command restores the site's files and the version it started with.",
    remediation: "Name one exact version that both packages have, as in `npx cairn update 1.0.0`. During a release, waiting a few minutes can be enough.",
    docsAnchor: 'is-it-working.md#fix-what-the-error-message-names',
  },
  'site.update-check-failed': {
    id: 'site.update-check-failed',
    severity: 'blocker',
    title: "A check failed after the install",
    why: "After the install, cairn update asks the new version which files it writes into the site, and updates the ones that nobody edited. It then runs the site's type check (npm run check) and the new version's cairn doctor. One of these steps failed, and a doctor warning counts as a failure. The command then restores the site's files and the version it started with.",
    remediation: "On the restored version, run `npm run check` and `npx cairn doctor`, and fix what they report. If both pass, the new version is the likely cause. Change the code that the output names to fit it, or return a taken-over page or part to the stock one with `npx cairn give-back <page>`. Commit your changes, then run the command again.",
    docsAnchor: 'is-it-working.md#fix-what-the-error-message-names',
  },
  'site.view-dropped': {
    id: 'site.view-dropped',
    severity: 'blocker',
    title: "The new version dropped a page or part that the site took over",
    why: "The site took over a page or part, and the version that cairn update installed no longer ships the stock file it came from. Without that file, cairn can't tell which files should use the site's copy. The command restores the site's files and the version it started with.",
    remediation: "If you edited a copy, save it outside the site's folder, because giving it back deletes the edits. Return each page or part named above to the stock one with `npx cairn give-back <page>`, adding --force for an edited copy. Commit the change, then run the update again. To keep the page or part as it is, stay on a version that still has it.",
    docsAnchor: 'is-it-working.md#fix-what-the-error-message-names',
  },
  'setup.folder-not-empty': {
    id: 'setup.folder-not-empty',
    severity: 'blocker',
    title: "The site's folder holds something setup doesn't expect",
    why: "Setup writes a new site into an empty folder. It also accepts the package files that npm leaves when it installs cairn, and any file that already holds the text setup would write. The folder holds something else, such as another project, a Git repository, or a file from an earlier run that was edited or was written for a different site name or cairn version. Writing over it could lose someone's work, so setup stops before it changes any of the site's files.",
    remediation: 'Setup needs an empty folder. Move everything listed above somewhere else, or choose a new folder. Then run the command again.',
    docsAnchor: 'is-it-working.md#fix-what-the-error-message-names',
  },
  'setup.state-unreadable': {
    id: 'setup.state-unreadable',
    severity: 'blocker',
    title: "Setup can't read a file it saved",
    why: "Setup saves two files so that a stopped run can go on. The inputs it was started with, such as the site's name, are in .cairn/setup.json. As it runs, it records what it learns, such as the ids of what it creates, in .cairn/run.json. It stops when it can't read one of these files, or when the contents aren't what it expects.",
    remediation: "If the message names .cairn/setup.json, delete that file, then run the command again with every input you gave it before, unchanged. Setup goes on from where it stopped. If it names .cairn/run.json, setup can't find what it created without that file, so correct the file if you can. Otherwise delete it and .cairn/app-key.json, delete what setup created in Cloudflare and GitHub, then run the command again.",
    docsAnchor: 'is-it-working.md#fix-what-the-error-message-names',
  },
  'setup.inputs-invalid': {
    id: 'setup.inputs-invalid',
    severity: 'blocker',
    title: "A setup input is missing or can't be used",
    why: "Setup saves its inputs in .cairn/setup.json and makes the whole site from them. An input is missing, isn't one setup accepts, or differs from the saved one. A changed input could leave the site partly made from the old value, so setup stops.",
    remediation: 'If the input differs from the saved one, leave it out to keep the saved value, or start again in a new folder to use the new one. Otherwise, add, correct, or remove the input the message names, then run the command again.',
    docsAnchor: 'is-it-working.md#fix-what-the-error-message-names',
  },
  'setup.step-failed': {
    id: 'setup.step-failed',
    severity: 'blocker',
    title: 'A setup step failed',
    why: "Some of setup's steps run another program, such as npm. The program couldn't start, stopped with an error, or didn't leave the result the step needs. The steps before this one are finished, and running setup again doesn't repeat them.",
    remediation: 'Fix the problem the message describes, then run the command again. Setup goes on from this step.',
    docsAnchor: 'is-it-working.md#fix-what-the-error-message-names',
  },
  'setup.no-terminal': {
    id: 'setup.no-terminal',
    severity: 'blocker',
    title: 'Setup needs a terminal',
    why: "Setup draws its questions on screen and waits for your keys. A pipe, a script, or a terminal that can't move its cursor doesn't allow that.",
    remediation: 'Run `npx cairn new` in a terminal window, not through a pipe or a script.',
    docsAnchor: 'is-it-working.md#fix-what-the-error-message-names',
  },
  'setup.over-ssh': {
    id: 'setup.over-ssh',
    severity: 'blocker',
    title: "Setup can't run over SSH",
    why: "GitHub sends each approval back to a browser on the computer that runs setup. Over SSH, that isn't the computer you browse from.",
    remediation: 'Run setup in a terminal on the computer you browse from.',
    docsAnchor: 'is-it-working.md#fix-what-the-error-message-names',
  },
  'setup.no-keyring': {
    id: 'setup.no-keyring',
    severity: 'blocker',
    title: 'This computer has no keychain setup can reach',
    why: "Setup has Cloudflare's `cf` tool protect your sign-in with the system keychain. Without a keychain, `cf` could only keep the sign-in in a plain file, so setup stops.",
    remediation: 'Run setup in a desktop session, or put a Cloudflare API token in `CAIRN_CF_SETUP_TOKEN`.',
    docsAnchor: 'is-it-working.md#fix-what-the-error-message-names',
  },
  'setup.sign-in-failed': {
    id: 'setup.sign-in-failed',
    severity: 'blocker',
    title: "Cloudflare sign-in didn't finish",
    why: "Setup signs you in with Cloudflare's `cf` tool, and `cf` stopped with an error. Setup shows that error with any secret removed.",
    remediation: 'Check your network connection, then run the command again.',
    docsAnchor: 'is-it-working.md#fix-what-the-error-message-names',
  },
  'setup.token-rejected': {
    id: 'setup.token-rejected',
    severity: 'blocker',
    title: 'Cloudflare rejected the token in `CAIRN_CF_SETUP_TOKEN`',
    why: 'Setup uses a supplied token only after checking it. The token has to be valid, and it has to let setup read your zones, which are your domains in Cloudflare, and create an account API token.',
    remediation: 'Check that the token is active, has no IP filter that excludes this computer, and can read zones and create account API tokens. Then run the command again.',
    docsAnchor: 'is-it-working.md#fix-what-the-error-message-names',
  },
  'setup.token-role-missing': {
    id: 'setup.token-role-missing',
    severity: 'blocker',
    title: "Your Cloudflare role can't create API tokens",
    why: 'Setup creates an account API token that GitHub uses to deploy the site. Cloudflare lets only a Super Administrator or a member with the API Token Provisioning role create one.',
    remediation: "Ask the account's owner for the Super Administrator or API Token Provisioning role, then run the command again.",
    docsAnchor: 'is-it-working.md#fix-what-the-error-message-names',
  },
  'setup.no-domain': {
    id: 'setup.no-domain',
    severity: 'blocker',
    title: 'The Cloudflare account has no active domain',
    why: "The site's address has to be on a domain that's active in your Cloudflare account. Setup looks for one before it creates anything.",
    remediation: 'Add a domain to Cloudflare, wait until it shows Active, then run the command again.',
    docsAnchor: 'is-it-working.md#fix-what-the-error-message-names',
  },
  'setup.address-in-use': {
    id: 'setup.address-in-use',
    severity: 'blocker',
    title: 'The address already has a DNS record',
    why: "Setup checks the address for A, AAAA, and CNAME records, and it doesn't replace a record it didn't make.",
    remediation: 'Choose another address, or delete the record in Cloudflare.',
    docsAnchor: 'is-it-working.md#fix-what-the-error-message-names',
  },
  'setup.name-taken': {
    id: 'setup.name-taken',
    severity: 'blocker',
    title: "Cloudflare already has something with this site's name",
    why: "Setup names the Worker, the database, and the bucket after the site, and it adds no suffix to a name that's taken.",
    remediation: 'Choose another site name, or delete the Worker, database, or bucket the message names.',
    docsAnchor: 'is-it-working.md#fix-what-the-error-message-names',
  },
  'setup.provider-unreachable': {
    id: 'setup.provider-unreachable',
    severity: 'blocker',
    title: "Setup couldn't reach Cloudflare or GitHub",
    why: 'Setup creates the site by calling Cloudflare and GitHub over the network, and one of those requests got no answer.',
    remediation: 'Check your network connection, then run the command again. Setup goes on from where it stopped.',
    docsAnchor: 'is-it-working.md#fix-what-the-error-message-names',
  },
  'setup.provider-refused': {
    id: 'setup.provider-refused',
    severity: 'blocker',
    title: 'Cloudflare or GitHub refused a request',
    why: "Cloudflare, GitHub, or Cloudflare's `cf` tool reported an error. Setup shows the error with any secret removed.",
    remediation: 'Read the message above. Then run the command again. Setup goes on from where it stopped.',
    docsAnchor: 'is-it-working.md#fix-what-the-error-message-names',
  },
  'setup.approval-timed-out': {
    id: 'setup.approval-timed-out',
    severity: 'blocker',
    title: "A browser approval wasn't finished in time",
    why: 'Setup opens a local page for the steps on GitHub, then waits for GitHub to send back each approval of the app. When 15 minutes pass without the next one, setup closes the page and stops.',
    remediation: 'Run the command again and finish the page setup opens.',
    docsAnchor: 'is-it-working.md#fix-what-the-error-message-names',
  },
  'setup.install-refused': {
    id: 'setup.install-refused',
    severity: 'blocker',
    title: "The GitHub App isn't installed on one empty repository",
    why: "The app must reach exactly one empty repository in your own GitHub account. Setup removes an install of the app that doesn't fit, and it stops after removing three.",
    remediation: 'Create an empty repository in your own account, then run the command again and install the app on that repository only.',
    docsAnchor: 'is-it-working.md#fix-what-the-error-message-names',
  },
  'setup.app-key-lost': {
    id: 'setup.app-key-lost',
    severity: 'blocker',
    title: "The GitHub App's key is gone",
    why: "GitHub gives setup the app's private key once, when the app is created. Setup has the app's ids from an earlier run but not its key, so setup can't sign in as the app.",
    remediation: 'Delete the app at the address the message names, then run the command again. Setup creates a new app.',
    docsAnchor: 'is-it-working.md#fix-what-the-error-message-names',
  },
  'setup.key-file-refused': {
    id: 'setup.key-file-refused',
    severity: 'blocker',
    title: "Setup won't use the key file",
    why: "Setup keeps the app's private key in `.cairn/app-key.json`. It stops when another file is already there, when others on this computer could open it, or when Git doesn't ignore it.",
    remediation: "Delete `.cairn/app-key.json` if you didn't expect it, check that the folder is yours alone, then run the command again.",
    docsAnchor: 'is-it-working.md#fix-what-the-error-message-names',
  },
  'setup.https-timeout': {
    id: 'setup.https-timeout',
    severity: 'blocker',
    title: "The site's address didn't answer in time",
    why: 'The site is deployed, but a new address can take a few minutes to answer. Setup tries it over HTTPS for 15 minutes, then stops.',
    remediation: 'Wait a few minutes, then run the command again. Setup waits again without redoing the deploy.',
    docsAnchor: 'is-it-working.md#fix-what-the-error-message-names',
  },
};

// The registry is shared identity, never working state; freeze every entry and the map itself.
for (const entry of Object.values(REGISTRY)) Object.freeze(entry);
Object.freeze(REGISTRY);

/** Resolve a condition by id. Throws on an unknown id, since ids are compile-time constants. */
export function condition(id: string): CairnCondition {
  const found = REGISTRY[id];
  if (!found) throw new Error(`cairn: unknown cairn condition: ${id}`);
  return found;
}

/** Where the published admin docs live; a condition's `docsAnchor` is relative to it. */
const ADMIN_DOCS = 'https://cairn.pub/docs/admin/';

/** The published page a condition's `docsAnchor` names, such as `.../is-it-working#<heading>`, or `undefined` with no anchor. */
export function conditionDocsUrl(entry: CairnCondition): string | undefined {
  return entry.docsAnchor ? ADMIN_DOCS + entry.docsAnchor.replace(/\.md(?=#|$)/, '') : undefined;
}

/** Every registered condition, for the checklist generator and coverage tests. */
export function allConditions(): CairnCondition[] {
  return Object.values(REGISTRY);
}
