// The cairn engine's diagnostic event vocabulary. Each name is the stable `type` a future
// admin-extension subscriber switches on, so it is public-observable API: renaming one is a
// breaking change. The packaged skill's log-events table is kept in step with this table.
//
// The grammar: `area[.subject].verb_phrase`. A past-tense verb phrase names an occurrence; a
// state adjective names a detected condition. `audit.sink.write_failed` conforms as written, area
// `audit`, subject `sink`, verb phrase `write_failed`. Every `reason`/`scope` value a record
// carries is snake_case.
//
// Two verbs cover every refusal-shaped event. `refused` names a decision the engine made on
// policy: the request or the state violates a rule the engine chose to enforce, and a different
// input would have succeeded. `failed` names a fault the engine did not choose: an upstream call
// errored, a resource was unavailable, or a runtime precondition broke regardless of what the
// request asked for.
/**
 * Every event name the engine emits through its logger, as a frozen table. A site validating an
 * event string read from untyped input (a webhook payload, a stored log line) checks it against
 * this array. Frozen, since a push would corrupt the vocabulary two gates parse.
 * @public
 */
export const CAIRN_LOG_EVENTS = Object.freeze([
  'auth.link.requested',
  'auth.link.refused',
  'auth.link.send_failed',
  'auth.link.sent',
  'auth.token.minted',
  'auth.token.rebound',
  'auth.token.confirmed',
  'auth.session.created',
  'auth.session.destroyed',
  'auth.session.destroy_failed',
  'auth.rate_limited',
  'auth.rate_limit_failed',
  'commit.succeeded',
  'commit.failed',
  'commit.reverted',
  'commit.refused',
  'config.invalid',
  'config.missing',
  'config.access_unmapped',
  'config.unread',
  'content.field_unmarked',
  'content.field_undeclared',
  'content.entry_invalid',
  'content.directive_unknown',
  'entry.published',
  'entry.discarded',
  'preview.token.minted',
  'preview.token.revoked',
  'preview.cleanup_failed',
  'preview.refused',
  'publish.failed',
  'publish.address_collided',
  'rename.address_collided',
  'entry.delete_refused',
  'entry.rename_refused',
  'entry.reference_check_failed',
  'entry.save_prior_read_failed',
  'github.unreachable',
  'health.failed',
  'guard.refused',
  'media.uploaded',
  'media.upload_failed',
  'media.delivery_failed',
  'media.orphans_reconciled',
  'media.resolve_missing',
  'include.missing',
  'include.read_failed',
  'media.deleted',
  'media.delete_refused',
  'media.bulk_deleted',
  'media.orphans_purged',
  'media.replaced',
  'media.replace_refused',
  'media.alt_propagated',
  'editor.added',
  'editor.removed',
  'editor.role_changed',
  'auth.role.unknown',
  'auth.identity.unknown',
  'auth.access.refused',
  'dictionary.added',
  'dictionary.add_conflict',
  'tidy.succeeded',
  'tidy.failed',
  'tidy.refused',
  'tidy.empty',
  'admin.attention_failed',
  'admin.action.audited',
  'admin.action.unaudited',
  'admin.action.session_absent',
  'admin.action.csrf_refused',
  'admin.action.failed',
  'admin.action.rate_limit_absent',
  'admin.action.rate_limit_failed',
  'admin.action.rate_limited',
  'admin.action.misconfigured',
  'audit.sink.call_failed',
  'turnstile.verify_failed',
  'audit.sink.write_failed',
] as const);

/**
 * Every event name the engine emits through its logger, one member per {@link CAIRN_LOG_EVENTS} entry.
 * @public
 */
export type CairnLogEvent = (typeof CAIRN_LOG_EVENTS)[number];

/**
 * The `reason` an `auth.access.refused` record carries: `'no_rule'` when the map has no rule for
 * the target, `'shadowed'` when a rule matches but a dynamic route segment hides it behind a
 * deeper key, and `'role'` for every other refusal (a role the rule does not list, the `editors`
 * floor, a none capability, `ownerOnly`, a not-owner session).
 */
export type AccessRefusedReason = 'no_rule' | 'shadowed' | 'role';

/**
 * The `reason` a `github.unreachable` record with `scope: 'health'` carries, and the `detail` the
 * live token check reports: `'key_refused'` for a 401 (GitHub rejected the signed App JWT),
 * `'installation_not_found'` for a 404, `'installation_suspended'` for a 403, `'token_request_refused'` for a 422 (GitHub refused the mint's request, not the key), and `'unreachable'`
 * for any other status, a network failure, or a timeout.
 */
export type GithubTokenCheckReason = 'key_refused' | 'installation_not_found' | 'installation_suspended' | 'token_request_refused' | 'unreachable';
