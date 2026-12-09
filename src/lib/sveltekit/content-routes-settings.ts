// cairn-cms: the tidy settings screen and the tag-vocabulary admin screen, both of which
// read-modify-commit the same committed site-config YAML. createSettingsActions closes over the
// shared ContentRoutesContext (content-routes-context.ts). createContentRoutesInternal builds
// that context once per call and passes it to every sibling factory.
import { redirect, error, fail, type ActionFailure } from '@sveltejs/kit';
import { log } from '../log/emit.js';
import {
  DEFAULT_TIDY_MODEL,
  resolveTidyConventions,
  parseSiteConfig,
  setTidy,
  validateTidyConventions,
  readVocabulary,
  setVocabulary,
  validateVocabulary,
} from '../nav/site-config.js';
import { parse as parseYaml } from 'yaml';
import { CairnError } from '../diagnostics/error.js';
import type { SiteConfig, TidyConventions, VocabularyEntry } from '../nav/site-config.js';
import { emptyManifest, parseManifest } from '../content/manifest.js';
import { hashBytes } from '../media/naming.js';
import { buildTagUsageIndex } from '../content/tag-usage-index.js';
import { requireEditor, requireEngineAccess } from './guard.js';
import { probeTidyKey } from './tidy-key-probe.js';
import { readCachedProbeResult, hasTidyKey, type TidyKeyProbeResult } from './tidy-key-health.js';
import type { ContentRoutesContext } from './content-routes-context.js';
import type { CairnEvent } from './types.js';
import { env } from './workers-env.js';
import { commitFailure, type CommitLogFields } from './commit-log.js';

/**
 * The two-tier tidy settings load. The developer tier is read-only: `enabled`,
 *  `keyConfigured`, and `model`/`modelLabel` are deploy-time facts the editor sees but cannot change.
 *  The editor tier is the resolved `conventions` block, written back through the save. The visibility
 *  gate is truthful: `enabled` is true only when `tidy.enabled` is set AND the API key is present, so
 *  the screen renders the convention list only then and the honest gate note otherwise. The key is a
 *  Worker secret, so `keyConfigured` is the presence of `ANTHROPIC_API_KEY` in the load's env, never
 *  the key itself; nothing here returns or logs the secret.
 * @public
 */
export interface SettingsData {
  /**
   * The truthful gate: tidy is enabled, the API key is present, and the key is not confirmed
   *  invalid by the active probe. The screen renders the editor tier only when this is true;
   *  otherwise it renders the honest gate note (missing setup) or the distinct broken-key note
   *  (present but rejected), never disabled controls.
   */
  enabled: boolean;
  /**
   * Whether `tidy.enabled` is set in the site config, independent of the key. The gate note's
   *  checklist reads this to show which deploy-time step is still open.
   */
  tidyEnabled: boolean;
  /** Whether the API key secret is present in the Worker env. A presence flag, never the key. */
  keyConfigured: boolean;
  /**
   * The active-probe verdict for the resolved key (save-500-honest-errors): `'missing'`
   *  when no key is present, `'valid'` when a zero-token Anthropic call accepts it, `'invalid'`
   *  when Anthropic rejects it (401/403, most likely revoked or mistyped), or `'unknown'` when the
   *  probe did not run (tidy is off) or could not reach Anthropic (a client with no probe surface,
   *  a network failure), a fail-soft result, never a false claim of invalid. Probed only when
   *  `tidyEnabled` and the key is present; a probe result also updates the shared key-health cache
   *  that gates `editLoad`'s Tidy control. Bounded by the same deadline as a tidy call and cached
   *  for a TTL window (save-500-hardening), so a run of settings navigations costs at most one
   *  live probe (`tidy-key-health.ts`'s `readCachedProbeResult`).
   */
  keyStatus: TidyKeyProbeResult | 'missing';
  /** The model id (a developer-tier fact, read-only on the screen). */
  model: string;
  /**
   * A plain-language label for the model id ("Claude Sonnet 5"), so the read-only fact is not a bare
   *  jargon token. Falls back to the raw id for an unknown model.
   */
  modelLabel: string;
  /**
   * The resolved editor-tier conventions: every field concrete, the screen's initial control state.
   *  Read from the site config committed on the default branch when the gate is open, falling back to
   *  the runtime config's values; the gate state needs no conventions.
   */
  conventions: TidyConventions;
  /**
   * The committed `tidy` block's version, which the screen posts back as the hidden `version` field
   *  so a save made against an older block refuses. Empty while the gate is closed, since that
   *  screen has no form to save.
   */
  version: string;
  /** The success flash a redirected save carries (`?saved=1`). */
  saved: boolean;
}

/**
 * The vocabulary admin screen's data: the committed tag vocabulary, a per-value cross-branch usage
 *  count, and the in-use-but-unlisted seed set. The usage overlay is best-effort, so it degrades to
 *  an empty `usage`/`unlisted` while the committed `vocabulary` stays visible when a read fails.
 * @public
 */
export interface VocabularyData {
  /** The committed `{ value, label }` entries, in config order. */
  vocabulary: VocabularyEntry[];
  /** Each vocabulary value to its cross-branch in-use count (main plus open cairn/* branches). */
  usage: Record<string, number>;
  /** Tags in use but absent from the vocabulary, with their count, sorted: the seed candidates. */
  unlisted: { value: string; count: number }[];
  /**
   * The committed vocabulary's version, which the screen posts back as the hidden `version` field so
   *  a save made against an older vocabulary refuses.
   */
  version: string;
  /** The success flash a redirected save carries (`?saved=1`). */
  saved: boolean;
}

/**
 * A refused tidy settings save: `fail(400)` on an invalid conventions payload, `fail(500)` on a
 *  malformed committed config, `fail(409)` when the posted `version` names an older tidy block or
 *  another commit moved the config's head during the save. Retired from the public surface; the module-level export stays, since
 *  `settingsSaveAction`'s return type composes into `createContentRoutesInternal`
 *  (`content-routes.ts`, a different module), which the `.d.ts` emitter must be able to name.
 */
export interface SettingsSaveFailure {
  error: string;
}

/**
 * A refused tag-vocabulary save: `fail(400)` on an invalid vocabulary payload, `fail(500)` on a
 *  malformed committed config, `fail(409)` when a removed value is still in use, the posted
 *  `version` names an older vocabulary, or another commit moved the config's head during the save. Retired from the public surface;
 *  the module-level export stays, since `vocabularySaveAction`'s return type composes into
 *  `createContentRoutesInternal` (`content-routes.ts`, a different module), which the `.d.ts`
 *  emitter must be able to name.
 */
export interface VocabularySaveFailure {
  error: string;
}

/**
 * Plain-language labels for the known tidy models, so the read-only model fact reads as a name rather
 *  than a bare id. An unknown id falls back to itself.
 */
const TIDY_MODEL_LABELS: Record<string, string> = {
  'claude-sonnet-5-5': 'Claude Sonnet 5.5',
  'claude-sonnet-5': 'Claude Sonnet 5',
  'claude-sonnet-4-6': 'Claude Sonnet 4.6',
  'claude-haiku-5-5': 'Claude Haiku 5.5',
  'claude-haiku-4-5': 'Claude Haiku 4.5',
};

/** The display label for a tidy model id, falling back to the raw id for an unknown model. */
function tidyModelLabel(model: string): string {
  return TIDY_MODEL_LABELS[model] ?? model;
}

/**
 * The result of {@link parseSiteConfigOrFail}: a literal `ok` discriminant, not a bare union of
 *  `SiteConfig` and `ActionFailure`, for a clear read at each call site regardless of how well `in`
 *  narrowing or `isActionFailure`'s negative branch happen to work on that union.
 */
type ParsedSiteConfig =
  | { ok: true; config: SiteConfig }
  | { ok: false; failure: ActionFailure<{ error: string }> };

/**
 * The generic copy a parse-error refusal answers with; the parser's actionable message stays
 *  in the `config.invalid` log record below, for the site's operator, not the editor's screen.
 */
const CONFIG_INVALID_MESSAGE = 'This section is not available. Let your site developer know.';

/**
 * The fail(409) copy a site-config save answers a stale `version` with: another save changed this
 *  section after the editor's screen loaded it, so saving again would only refuse again.
 */
const STALE_SECTION_MESSAGE =
  'Someone else saved a change here after you opened this page. Reload to see it. Reloading clears your edits.';

/**
 * The fail(409) copy a site-config save answers when the editor's screen could not read the config
 *  when it loaded. The screen showed an empty or default section, so the save is refused rather
 *  than overwrite what the editor never saw.
 */
const UNREAD_SECTION_MESSAGE =
  "This page couldn't read your saved settings when it opened, so your change wasn't saved. Reload to try again. Reloading clears your edits.";

/**
 * The fail(409) copy a site-config save answers a lost commit race with: another commit moved the
 *  default branch between this save's read and its commit, and a second try reads the new head.
 */
export const COMMIT_RACE_MESSAGE = 'Another change was saved at the same moment. Save again.';

/** The `version` of a section the committed site config does not hold, or of a config that is absent. */
const ABSENT_SECTION_VERSION = 'absent';

/**
 * The `version` a load answers when it could not read the config. It matches no computed version,
 *  so a save from a screen that never saw the committed section refuses rather than overwrites it.
 */
export const UNREAD_SECTION_VERSION = 'unread';

/** Which part of the committed site config a `version` covers. */
export type SiteConfigSection = { menu: string } | 'tidy' | 'vocabulary';

/** The lowercase hex SHA-256 of a string's UTF-8 bytes. */
function sha256Hex(text: string): Promise<string> {
  return hashBytes(new TextEncoder().encode(text));
}

/**
 * The `version` of one section of the committed site config: the SHA-256 hex digest of the section
 *  as the file holds it, or a fixed marker when the file or the section is absent. It reads the
 *  committed YAML only, never a value the runtime resolves, so a deploy that changes a default
 *  leaves every open screen's version current. A load and a save call this on the same raw read, so
 *  equal text gives an equal version. A file that is not valid YAML, or whose section cannot be
 *  serialized (a self-referencing alias), digests its whole text, which still changes when anyone
 *  edits it.
 */
export async function siteConfigSectionVersion(raw: string | null, section: SiteConfigSection): Promise<string> {
  if (raw === null) return ABSENT_SECTION_VERSION;
  let serialized: string | undefined;
  try {
    const parsed: unknown = parseYaml(raw);
    // Own keys only, so a menu named like an Object.prototype member (`constructor`) reads its entry.
    const own = (node: unknown, key: string): unknown =>
      typeof node === 'object' && node !== null && Object.hasOwn(node, key)
        ? (node as Record<string, unknown>)[key]
        : undefined;
    const value = typeof section === 'object' ? own(own(parsed, 'menus'), section.menu) : own(parsed, section);
    serialized = value === undefined ? undefined : JSON.stringify(value);
  } catch {
    return sha256Hex(`file:${raw}`);
  }
  if (serialized === undefined) return ABSENT_SECTION_VERSION;
  return sha256Hex(`section:${serialized}`);
}

/**
 * Whether a save may go ahead under the stale-copy check. A post with no `version`, or an empty one,
 *  skips the check, so a site's own form that predates the field keeps saving.
 */
export async function postedVersionIsCurrent(
  form: FormData,
  raw: string | null,
  section: SiteConfigSection,
): Promise<boolean> {
  const posted = form.get('version');
  if (typeof posted !== 'string' || posted === '') return true;
  return posted === (await siteConfigSectionVersion(raw, section));
}

/**
 * The refusal for a save whose posted version is not current, logged so an operator can tell the
 *  two causes apart. A post from a screen whose load could not read the config is `config.unread`
 *  with its own sentence; any other mismatch is another save that landed first, `commit.refused`
 *  with `reason: 'stale'`. Neither commits anything.
 */
export function staleSectionRefusal(form: FormData, fields: CommitLogFields): ActionFailure<{ error: string }> {
  if (form.get('version') === UNREAD_SECTION_VERSION) {
    log.warn('config.unread', fields);
    return fail(409, { error: UNREAD_SECTION_MESSAGE });
  }
  log.warn('commit.refused', { ...fields, reason: 'stale' });
  return fail(409, { error: STALE_SECTION_MESSAGE });
}

/**
 * Parse the committed site-config YAML, refusing in place with `fail(500, { error })` on a
 *  `config.site-config-invalid` refusal. A malformed config is an operator fault (a misplaced or
 *  unrecognized key), not an editor mistake, but it still blocks this save, so it answers the screen that
 *  posted rather than navigating away from the editor's unsaved work; both screens now receive
 *  `form`, so the refusal reaches them the same way a conflict does. The response carries generic
 *  copy rather than the parser's message, which can echo a misplaced key or value straight
 *  from the committed file; the actionable detail stays in the log record below, for the site's
 *  operator. Any other error propagates unchanged. `scope` names the calling screen (`'settings'`
 *  or `'vocabulary'`). It is not enough on its own for either caller: settingsLoad's and
 *  vocabularyLoad's degrade-path emits carry the same `scope` and `conditionId`, so the record
 *  alone cannot tell this refusal path from a load's degrade path; only the reference doc's prose
 *  (a load degrades, a save refuses) does.
 */
function parseSiteConfigOrFail(raw: string, scope: 'settings' | 'vocabulary'): ParsedSiteConfig {
  try {
    return { ok: true, config: parseSiteConfig(raw) };
  } catch (err) {
    if (!(err instanceof CairnError && err.conditionId === 'config.site-config-invalid')) throw err;
    log.error('config.invalid', {
      scope,
      conditionId: 'config.site-config-invalid',
      error: String(err),
    });
    return { ok: false, failure: fail(500, { error: CONFIG_INVALID_MESSAGE }) };
  }
}

/** Build the tidy settings and tag-vocabulary loads and saves, closed over the shared context. */
export function createSettingsActions(ctx: ContentRoutesContext) {
  const { runtime } = ctx;

  /**
   * Load the two-tier tidy settings. The developer tier (enabled, key, model) is
   *  read-only; the editor tier is the resolved conventions block. The visibility gate is truthful: the
   *  `enabled` flag is true only when `tidy.enabled` is set, the key is present, AND the key is not
   *  confirmed invalid, so the screen renders the convention list only then. No secret is returned: only
   *  a presence flag and the probe verdict for the key. When the gate is open the conventions are read
   *  from the committed site config on the default branch, so the screen shows what a save wrote. The
   *  tidy action's prompt reads the runtime config, which holds the values the Worker deployed with, so
   *  the two differ between a save and its deploy; the save message says so. A missing file, a failed
   *  read, or a config with no conventions falls back to the runtime value; a file that fails to parse
   *  falls back too, and logs the operator fault.
   *
   *  The active key probe (save-500-honest-errors) runs only when tidy is on and the key is
   *  present, since it would otherwise spend a network round trip proving nothing the screen can use.
   *  A confirmed-invalid key still counts as `keyConfigured` (the checklist item stays checked; the
   *  problem is correctness, not presence) but closes the gate, and an unverifiable probe (`'unknown'`,
   *  a network hiccup or a dev client with no probe surface) never closes it: the gate fails open on an
   *  unproven state, closing only on a confirmed rejection.
   *
   *  The probe itself is bounded and cached (save-500-hardening): it consults `readCachedProbeResult`
   *  first and reuses a fresh verdict, so a run of settings navigations spends at most one live
   *  round trip within the TTL window; only a stale-or-absent record calls `probeTidyKey`, which is
   *  itself bounded by `ctx.tidyTimeoutMs`, the same deadline a tidy call gets, rather than the
   *  Anthropic SDK's multi-minute default.
   */
  async function settingsLoad(event: CairnEvent): Promise<SettingsData> {
    const editor = requireEditor(event);
    requireEngineAccess(runtime.access, editor, 'settings');
    const tidy = runtime.tidy;
    const tidyEnabled = tidy?.enabled === true;
    const keyPresent = hasTidyKey();
    const model = tidy?.model || DEFAULT_TIDY_MODEL;
    let keyStatus: SettingsData['keyStatus'] = keyPresent ? 'unknown' : 'missing';
    if (tidyEnabled && keyPresent) {
      const cached = readCachedProbeResult();
      if (cached !== null) {
        keyStatus = cached;
      } else {
        const apiKey = typeof env.ANTHROPIC_API_KEY === 'string' ? env.ANTHROPIC_API_KEY : '';
        keyStatus = await probeTidyKey(ctx.anthropicClient({ apiKey }), ctx.tidyTimeoutMs);
      }
    }
    const enabled = tidyEnabled && keyPresent && keyStatus !== 'invalid';
    let conventions: TidyConventions = resolveTidyConventions(tidy?.conventions);
    let version = '';
    if (enabled) {
      let raw: string | null = null;
      version = UNREAD_SECTION_VERSION;
      try {
        const backend = ctx.resolveBackend(event);
        raw = await backend.readFile(runtime.siteConfigPath, backend.defaultBranch);
        version = await siteConfigSectionVersion(raw, 'tidy');
        if (raw === null) log.warn('config.missing', { scope: 'settings', path: runtime.siteConfigPath });
        const committed = raw === null ? undefined : parseSiteConfig(raw).tidy?.conventions;
        // An absent file logs config.missing above; an absent or empty block keeps the deployed values
        // silently. Anything else is validated, so a hand-edited bad value (including a non-object)
        // throws into the catch, logs, and falls back.
        if (committed != null) conventions = resolveTidyConventions(validateTidyConventions(committed));
      } catch (err) {
        // A read failure (raw still null) degrades silently: an outage is not a config fault. A throw
        // after the read is a parse or validation failure, named in the log for the site's operator.
        if (raw !== null) {
          log.error('config.invalid', {
            scope: 'settings',
            conditionId: 'config.site-config-invalid',
            error: String(err),
          });
        }
      }
    }
    return {
      enabled,
      tidyEnabled,
      keyConfigured: keyPresent,
      keyStatus,
      model,
      modelLabel: tidyModelLabel(model),
      conventions,
      version,
      saved: event.url.searchParams.get('saved') === '1',
    };
  }

  /**
   * Save the editor-tier tidy conventions: validate the posted block, then read-modify-commit it into
   *  the same committed YAML the nav editor writes, with the session editor as author. The transport is
   *  the nav save's exactly: a form POST carrying the conventions JSON and the `version` its load
   *  returned, a 409 when that version names an older tidy block, and a head-guarded `backend.commit`
   *  whose lost race is answered in place with the save-again copy. Only the conventions
   *  block is written (setTidy leaves `tidy.enabled` and `tidy.model` untouched), so an editor's save can
   *  never flip the developer-tier deploy facts. The save refuses before any commit when tidy is not
   *  enabled, so the gate state's absent editor tier can never be saved past.
   */
  async function settingsSaveAction(event: CairnEvent): Promise<ActionFailure<SettingsSaveFailure>> {
    const editor = requireEditor(event);
    requireEngineAccess(runtime.access, editor, 'settings');
    // The editor tier does not exist when tidy is off, so a save in that state is a 404 (no editable
    // surface to commit), the server half of the truthful gate.
    if (runtime.tidy?.enabled !== true) throw error(404, 'Tidy is not enabled for this site');

    const form = await event.request.formData();
    let conventions: TidyConventions;
    try {
      conventions = validateTidyConventions(JSON.parse(String(form.get('conventions') ?? '{}')));
    } catch (err) {
      const message = err instanceof CairnError ? err.detail : 'Invalid tidy settings';
      return fail(400, { error: message } satisfies SettingsSaveFailure);
    }

    const path = runtime.siteConfigPath;
    const backend = ctx.resolveBackend(event);
    // Read the head BEFORE the content, so this expectedHead is at-or-before the bytes the commit
    // merges. The settings write lands on the default branch and triggers a deploy, so it is
    // fail-closed: a concurrent commit to the config moves the head off this value and the commit
    // throws a conflict, answered below with the save-again copy rather than a last-writer-wins. A
    // change made since the screen loaded is the posted version's job, checked once the bytes are read.
    const head = await backend.branchHead(backend.defaultBranch);
    const raw = await backend.readFile(path, backend.defaultBranch);
    if (raw === null) throw error(404, 'Site config not found');
    const commitFields = { scope: 'settings' as const, id: 'tidy', editor: editor.email };
    if (!(await postedVersionIsCurrent(form, raw, 'tidy'))) {
      return staleSectionRefusal(form, commitFields);
    }
    // Parse first so a malformed file fails before the write rather than committing onto a broken base.
    const parsedConfig = parseSiteConfigOrFail(raw, 'settings');
    if (!parsedConfig.ok) return parsedConfig.failure;

    try {
      await backend.commit(
        backend.defaultBranch,
        [{ path, content: setTidy(raw, conventions) }],
        { name: editor.displayName, email: editor.email },
        'Update tidy settings',
        head ?? undefined,
      );
      log.info('commit.succeeded', commitFields);
    } catch (err) {
      return commitFailure(commitFields, err, { error: COMMIT_RACE_MESSAGE } satisfies SettingsSaveFailure);
    }

    throw redirect(303, '/admin/settings?saved=1');
  }

  /**
   * Load the tag-vocabulary admin screen: the committed vocabulary plus a per-value
   *  cross-branch usage count and the in-use-but-unlisted seed set. The committed list is read on the
   *  default branch and degrades to `[]` on a read or parse failure, mirroring navLoad, so the screen
   *  still opens. The usage overlay is best-effort and separate, mirroring mediaLibraryLoad: the
   *  manifest read and the non-strict buildTagUsageIndex share one try/catch that degrades `usage` to
   *  `{}` and `unlisted` to `[]` on any failure, keeping the committed vocabulary visible. The safety
   *  boundary is the strict gate on vocabularySaveAction, never this load, so degrading here is correct.
   */
  async function vocabularyLoad(event: CairnEvent): Promise<VocabularyData> {
    const editor = requireEditor(event);
    requireEngineAccess(runtime.access, editor, 'vocabulary');
    const backend = ctx.resolveBackend(event);

    let vocabulary: VocabularyEntry[] = [];
    let raw: string | null = null;
    let version = UNREAD_SECTION_VERSION;
    try {
      raw = await backend.readFile(runtime.siteConfigPath, backend.defaultBranch);
      if (raw === null) log.warn('config.missing', { scope: 'vocabulary', path: runtime.siteConfigPath });
      version = await siteConfigSectionVersion(raw, 'vocabulary');
    } catch {
      // An unreadable config degrades to an empty vocabulary; a save refuses until the file exists
      // and the screen is reloaded, since the unread version matches nothing.
      raw = null;
    }
    if (raw !== null) {
      try {
        vocabulary = readVocabulary(parseSiteConfig(raw));
      } catch (err) {
        // A malformed config keeps the same degrade rather than failing the screen closed; the
        // swallow names the operator fault in the log, as navLoad does.
        log.error('config.invalid', {
          scope: 'vocabulary',
          conditionId: 'config.site-config-invalid',
          error: String(err),
        });
        vocabulary = [];
      }
    }

    // The usage overlay is best-effort: a transient manifest or branch-list failure must keep the
    // committed vocabulary visible, never 500 the whole screen (the dispatcher has no load-level
    // try/catch, and the non-strict index still rethrows a listBranches failure). The strict gate on
    // the save is the safety boundary, not this read.
    let usage: Record<string, number> = {};
    let unlisted: { value: string; count: number }[] = [];
    try {
      const manifestRaw = await backend.readFile(runtime.manifestPath, backend.defaultBranch);
      const manifest = manifestRaw === null ? emptyManifest() : parseManifest(manifestRaw);
      const usageIndex = await buildTagUsageIndex(backend, runtime.concepts, manifest, {});
      const listed = new Set(vocabulary.map((entry) => entry.value));
      usage = Object.fromEntries(vocabulary.map((entry) => [entry.value, usageIndex.get(entry.value)?.length ?? 0]));
      unlisted = [...usageIndex]
        .filter(([value]) => !listed.has(value))
        .map(([value, rows]) => ({ value, count: rows.length }))
        .sort((a, b) => a.value.localeCompare(b.value));
    } catch {
      usage = {};
      unlisted = [];
    }

    return { vocabulary, usage, unlisted, version, saved: event.url.searchParams.get('saved') === '1' };
  }

  /**
   * Save the tag vocabulary: validate the posted list, gate a delete on cross-branch usage
   *  failing closed, then read-modify-commit the `vocabulary` key into the same committed YAML the
   *  nav and settings saves write. The transport is settingsSaveAction's exactly: a form POST carrying the
   *  vocabulary JSON and its `version`, a 409 for an older vocabulary, and a head-guarded
   *  backend.commit whose lost race is answered in place with the save-again copy. The delete gate is the safety boundary: a removed value still in use anywhere the
   *  strict index reads (main plus open cairn/* branches) is rejected by name, so a still-used tag can
   *  never be deleted out from under a draft. Rename (label change, same value) and add always commit.
   */
  async function vocabularySaveAction(event: CairnEvent): Promise<ActionFailure<VocabularySaveFailure>> {
    const editor = requireEditor(event);
    requireEngineAccess(runtime.access, editor, 'vocabulary');

    const form = await event.request.formData();
    let posted: VocabularyEntry[];
    try {
      posted = validateVocabulary(JSON.parse(String(form.get('vocabulary') ?? '[]')));
    } catch (err) {
      // A SyntaxError from JSON.parse embeds a snippet of the posted string in its message
      // (V8's diagnostic), so it gets fixed, generic copy rather than reflecting posted-body
      // content into the alert. A validation refusal's `detail` stays safe to surface directly (each
      // attacker-influenced value it names is already regex-constrained before it is embedded), and
      // the editor reads it without the developer-facing remedy that `message` carries.
      if (err instanceof SyntaxError) {
        return fail(400, { error: 'That vocabulary could not be read. Reload and try again.' } satisfies VocabularySaveFailure);
      }
      const message = err instanceof CairnError ? err.detail : 'Invalid vocabulary';
      return fail(400, { error: message } satisfies VocabularySaveFailure);
    }

    const path = runtime.siteConfigPath;
    const backend = ctx.resolveBackend(event);
    // Read the head BEFORE the content, so this expectedHead is at-or-before the bytes the commit
    // merges. The vocabulary write lands on the default branch and triggers a deploy, so it is
    // fail-closed: a concurrent commit to the config moves the head off this value and the commit
    // throws a conflict, answered below with the save-again copy rather than a last-writer-wins. A
    // change made since the screen loaded is the posted version's job, checked once the bytes are read.
    const head = await backend.branchHead(backend.defaultBranch);
    const raw = await backend.readFile(path, backend.defaultBranch);
    if (raw === null) throw error(404, 'Site config not found');
    const commitFields = { scope: 'vocabulary' as const, id: 'site-config', editor: editor.email };
    if (!(await postedVersionIsCurrent(form, raw, 'vocabulary'))) {
      return staleSectionRefusal(form, commitFields);
    }

    // The delete gate: any value in the current vocabulary but absent from the posted one is being
    // removed, and a removed value still in use anywhere the strict index reads must block the save.
    const parsedConfig = parseSiteConfigOrFail(raw, 'vocabulary');
    if (!parsedConfig.ok) return parsedConfig.failure;
    const current = readVocabulary(parsedConfig.config);
    const postedValues = new Set(posted.map((entry) => entry.value));
    const removed = current.filter((entry) => !postedValues.has(entry.value)).map((entry) => entry.value);
    if (removed.length > 0) {
      const manifestRaw = await backend.readFile(runtime.manifestPath, backend.defaultBranch);
      const manifest = manifestRaw === null ? emptyManifest() : parseManifest(manifestRaw);
      // strict: a transient branch-read failure must not read a still-used value as free, so it
      // rethrows and the save fails rather than deleting an in-use tag.
      const usageIndex = await buildTagUsageIndex(backend, runtime.concepts, manifest, { strict: true });
      const inUse = removed.find((value) => (usageIndex.get(value)?.length ?? 0) > 0);
      if (inUse !== undefined) {
        const message = `The tag "${inUse}" is still in use, so it cannot be deleted. Remove it from your content first.`;
        return fail(409, { error: message } satisfies VocabularySaveFailure);
      }
    }

    try {
      await backend.commit(
        backend.defaultBranch,
        [{ path, content: setVocabulary(raw, posted) }],
        { name: editor.displayName, email: editor.email },
        'Update tag vocabulary',
        head ?? undefined,
      );
      log.info('commit.succeeded', commitFields);
    } catch (err) {
      return commitFailure(commitFields, err, { error: COMMIT_RACE_MESSAGE } satisfies VocabularySaveFailure);
    }

    throw redirect(303, '/admin/vocabulary?saved=1');
  }

  return { settingsLoad, settingsSaveAction, vocabularyLoad, vocabularySaveAction };
}
