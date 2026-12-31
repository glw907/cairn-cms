// cairn-cms: the entry destructive cluster (deleteAction, listDeleteAction, renameAction). All
// three share deleteEntry, the block-until-clean delete core both delete entry points call with an
// already-validated id; rename is unrelated to delete's core but sits here as this cluster's
// second branch-lifecycle-adjacent verb (both mutate main directly, unlike the write cluster's
// pending-branch saves or the revert cluster's branch-collision handling).
// createEntryDestructiveActions closes over the shared ContentRoutesContext
// (content-routes-context.ts), which createContentRoutesInternal builds once and passes to every
// sibling factory.
import { redirect, error, fail, type ActionFailure } from '@sveltejs/kit';
import { findConcept, FRAGMENTS_CONCEPT_ID } from '../content/concepts.js';
import { formatCairnToken, rewriteCairnLink } from '../content/links.js';
import { rewriteIncludeDirective, readIncludes } from '../content/includes.js';
import { heldAddress } from '../content/advisories.js';
import { buildCrossBranchIndex } from '../content/cross-branch-index.js';
import type { Backend } from '../github/backend.js';
import { CommitConflictError } from '../github/types.js';
import { canReach } from '../auth/access.js';
import { rewriteFrontmatterReference } from '../content/references.js';
import { buildReferenceIndex } from '../content/reference-index.js';
import { isValidId, filenameFromId, slugFromId, renameId } from '../content/ids.js';
import type { FileChange } from '../github/repo.js';
import { pendingBranch } from '../content/pending.js';
import {
  manifestEntryFromFile,
  formatManifest,
  upsertEntry,
  removeEntry,
  inboundLinks,
  inboundReferences,
  inboundIncludes,
  type EntryRef,
} from '../content/manifest.js';
import { log } from '../log/emit.js';
import { distinctEntryCount } from './content-routes-media-shared.js';
import { requireEditor, requireEngineAccess } from './guard.js';
import type { ConceptDescriptor } from '../content/types.js';
import type { Editor } from '../auth/types.js';
import type { ContentRoutesContext } from './content-routes-context.js';
import type { CairnEvent } from './types.js';
import {
  conceptOf,
  requireEntryFromParams,
  clearPreviewTokens,
  manifestRow,
  invalidIdMessage,
  type ContentFormFailure,
} from './content-routes-shared.js';
import { commitFailure } from './commit-log.js';

/**
 * The entries whose open `cairn/*` branch includes the fragment, in the {@link EntryRef} shape
 *  (permalink empty: the edit is unpublished). Strict, so a branch read failure rejects and the
 *  caller fails closed; main rows are omitted because the manifest's includes already cover main.
 *  Publish-all runs no save guard, so a pending include stranded by a delete or rename would
 *  dangle at the build.
 */
async function pendingIncluders(backend: Backend, concepts: ConceptDescriptor[], fragmentId: string): Promise<EntryRef[]> {
  const index = await buildCrossBranchIndex<EntryRef>(
    backend,
    concepts,
    [],
    ({ concept, id, frontmatter, body }) =>
      readIncludes(body).map((fid) => ({
        key: fid,
        entry: {
          concept: concept.id,
          id,
          title: typeof frontmatter.title === 'string' && frontmatter.title ? frontmatter.title : id,
          permalink: '',
        },
      })),
    { strict: true },
  );
  return index.get(fragmentId) ?? [];
}

/** What a delete or rename answers when main moved, or has no head, before its commit could land. */
const CHANGED_SINCE_OPENED = 'This entry changed since you opened it. Reload and try again.';

/** An entry as a refusal names it. */
function entryName(row: { concept: string; id: string }): string {
  return `${row.concept}/${row.id}`;
}

/** The drafts blocking a delete or rename, split by whether the editor may be told their names. */
interface DraftSplit {
  /** The drafts the editor can open, by name. */
  open: string[];
  /** How many more there are that the editor can't open. */
  closed: number;
  /** Every blocking draft, counted once each. */
  total: number;
}

/** The conflict a write to main raises when main has no head to commit on. */
function noHead(backend: Backend): CommitConflictError {
  return new CommitConflictError(`${backend.defaultBranch} (no head)`);
}

/** The sentence that stands in for the drafts a refusal can't name to this editor. */
function closedDraftsSentence(count: number): string {
  return `Another editor has unpublished edits in ${count} ${count === 1 ? 'entry' : 'entries'} you can't open.`;
}

/**
 * Word a delete's refusal when some blocking drafts are closed to the editor: `total` entries block
 *  it, `named` are the ones the message may name, and `closed` counts the drafts it may not.
 */
function closedDeleteRefusal(id: string, verb: 'include' | 'reference', total: number, named: string[], closed: number): string {
  const including = named.length ? `, including ${named.join(', ')}` : '';
  return `Cannot delete ${id}: ${total} ${total === 1 ? `entry ${verb}s` : `entries ${verb}`} it${including}. ${closedDraftsSentence(closed)}`;
}

/**
 * A refused delete: `fail(409)` while other entries still link to (or include) this one. Stays
 *  module-exported (`convention-internal-sibling-comment`), unlike its siblings here, because
 *  `reproductions/stories/publish.ts` imports it directly for the `publish/refusal-banner` fixture;
 *  every route action still reads the flattened, publicly exported {@link ContentFormFailure}.
 */
export interface DeleteFailure {
  /** The one-line human summary every content action failure carries. */
  error: string;
  /**
   * The entries whose bodies link to (or include) the refused one, for the blockers list. Empty when
   *  a blocking draft is one the editor can't open: `error` then carries the whole refusal, since the
   *  list's own heading would count only the rows it shows.
   */
  inboundLinks: EntryRef[];
  /**
   * Which gate refused, so the admin copy names the real blocker. Absent reads as `'link'`. A
   *  fragment can be blocked by either gate, and the links gate runs first, so the concept alone
   *  does not identify the cause: only the refusing gate knows.
   */
  inboundKind?: 'link' | 'include';
  /** The refused entry's id, so a list view marks the right row. */
  id: string;
}

/**
 * A refused rename: `fail(400)` on a bad slug, `fail(409)` on a collision or pending edits.
 *  Module-internal (`convention-internal-sibling-comment`): flattened into
 *  {@link ContentFormFailure}; stays only as a `satisfies` validation shape.
 */
interface RenameFailure {
  /** The one-line human summary every content action failure carries. */
  error: string;
}

/**
 * Build the entry destructive cluster, closed over the shared content-routes context: delete and
 *  rename. The read cluster (create, edit, history) lives in `content-routes-entry-read.ts`, the
 *  write cluster (save, publish, publish-all, discard) lives in `content-routes-entry-write.ts`,
 *  and the revert cluster lives in `content-routes-entry-revert.ts`.
 */
export function createEntryDestructiveActions(ctx: ContentRoutesContext) {
  const { runtime } = ctx;

  /** Log one policy refusal of a delete or rename; `count` is omitted where the site counts nothing. */
  function logRefused(
    event: 'entry.delete_refused' | 'entry.rename_refused',
    editor: Editor,
    concept: ConceptDescriptor,
    id: string,
    reason: string,
    count?: number,
  ): void {
    log.warn(event, { editor: editor.email, concept: concept.id, id, reason, ...(count === undefined ? {} : { count }) });
  }

  /**
   * Split the drafts blocking a delete or rename into the names this editor may read and the count of
   *  the rest. A draft in a concept the access map closes to the editor is only ever counted, since
   *  its id and title are what the map keeps from them.
   */
  function splitDrafts(editor: Editor, drafts: { concept: string; id: string }[]): DraftSplit {
    const open = new Set<string>();
    const closed = new Set<string>();
    for (const draft of drafts) (canReach(runtime.access, editor, draft.concept) ? open : closed).add(entryName(draft));
    return { open: [...open], closed: closed.size, total: open.size + closed.size };
  }

  /** Word a rename's refusal over other editors' drafts; `lead` opens the sentence that names the open ones. */
  function draftsRefusal(lead: string, { open, closed }: DraftSplit): string {
    return [
      ...(open.length ? [`${lead}: ${open.join(', ')}.`] : []),
      ...(closed ? [closedDraftsSentence(closed)] : []),
      'Ask them to publish or discard, then rename.',
    ].join(' ');
  }

  /** Log one fail-closed read fault of a delete or rename, whatever status the site answers. */
  function logCheckFailed(editor: Editor, concept: ConceptDescriptor, id: string, action: 'delete' | 'rename', err: unknown): void {
    log.warn('entry.reference_check_failed', {
      editor: editor.email,
      concept: concept.id,
      id,
      action,
      error: err instanceof Error ? err.message : String(err),
    });
  }

  /**
   * The shared delete core. Block-until-clean: refuse while inbound links exist (naming them), else
   *  commit the file removal and the manifest patch in one commit. The inbound recheck here is the
   *  authoritative gate, closing the load-to-delete race. Every read of main names the commit main
   *  pointed at when the delete began, and the commit lands only on that head, so a change published
   *  meanwhile refuses the delete. Both the editor delete (id from params) and
   *  the list delete (id from the form body) call this with an already-validated id, so the guard is
   *  enforced once.
   */
  async function deleteEntry(
    event: CairnEvent,
    concept: ConceptDescriptor,
    id: string,
    editor: Editor,
  ): Promise<ActionFailure<ContentFormFailure>> {
    const path = `${concept.dir}/${filenameFromId(id)}`;
    const backend = ctx.resolveBackend(event);
    const commitFields = { concept: concept.id, id, editor: editor.email };
    const changed = { error: CHANGED_SINCE_OPENED, inboundLinks: [], id } satisfies DeleteFailure;

    // Read by commit id, never by branch name: a lagging read of the branch could answer with bytes
    // older than the head the commit is guarded on, and the commit would then land them.
    const mainHead = await backend.branchHead(backend.defaultBranch);
    if (mainHead === null) {
      return commitFailure(commitFields, noHead(backend), changed);
    }

    // An absent manifest degrades the inbound gate to "allow": with no manifest there is nothing to
    // check, and the build's cairn: backstop still catches any dangling token, mirroring saveAction.
    const manifest = await ctx.readManifest(backend, mainHead);
    const inbound = inboundLinks(manifest, concept.id, id);
    if (inbound.length) {
      logRefused('entry.delete_refused', editor, concept, id, 'inbound_links', inbound.length);
      return fail(409, {
        error: `Cannot delete ${id}: ${inbound.length} ${inbound.length === 1 ? 'entry links' : 'entries link'} to it.`,
        inboundLinks: inbound,
        id,
      } satisfies DeleteFailure);
    }

    // The fragments-concept delete guard: a fragment id is unique within the fragments concept (the
    // only concept an ::include directive can target), so only this concept's entries need the check.
    // The manifest arm degrades to allow on an absent manifest, like the links gate above; the
    // pending-branch arm below is fail-closed, since the build only sees main.
    if (concept.id === FRAGMENTS_CONCEPT_ID) {
      const includers = inboundIncludes(manifest, id);
      if (includers.length) {
        logRefused('entry.delete_refused', editor, concept, id, 'inbound_includes', includers.length);
        return fail(409, {
          error: `Cannot delete ${id}: ${includers.length} ${includers.length === 1 ? 'entry includes' : 'entries include'} it. Remove the include first.`,
          inboundLinks: includers,
          inboundKind: 'include',
          id,
        } satisfies DeleteFailure);
      }
      let pending: EntryRef[];
      try {
        pending = await pendingIncluders(backend, runtime.concepts, id);
      } catch (err) {
        logCheckFailed(editor, concept, id, 'delete', err);
        return fail(503, {
          error: 'Could not verify where this fragment is included. Try again.',
          inboundLinks: [],
          id,
        } satisfies DeleteFailure);
      }
      if (pending.length) {
        logRefused('entry.delete_refused', editor, concept, id, 'pending_includes', pending.length);
        const { open, closed, total } = splitDrafts(editor, pending);
        if (closed > 0) {
          return fail(409, {
            error: closedDeleteRefusal(id, 'include', total, open, closed),
            inboundLinks: [],
            inboundKind: 'include',
            id,
          } satisfies DeleteFailure);
        }
        return fail(409, {
          error: `Cannot delete ${id}: ${pending.length} ${pending.length === 1 ? 'entry includes' : 'entries include'} it in unpublished edits. Remove the include first.`,
          inboundLinks: pending,
          inboundKind: 'include',
          id,
        } satisfies DeleteFailure);
      }
    }

    // Cross-branch reference gate (fail-closed). A strict reference index unions main's published edges
    // and every open cairn/* branch; unlike the main-only body-link gate above, it does NOT degrade to
    // allow when it cannot read, because the build's verifyReferences backstop only sees main. A
    // transient branch-read failure that looked like "no references" would let a delete strand an
    // inbound edge held in an unpublished draft, so refuse with a 503 rather than proceed.
    let refIndex: Awaited<ReturnType<typeof buildReferenceIndex>>;
    try {
      refIndex = await buildReferenceIndex(backend, runtime.concepts, manifest, { strict: true });
    } catch (err) {
      logCheckFailed(editor, concept, id, 'delete', err);
      return fail(503, {
        error: 'Could not verify where this entry is referenced. Try again.',
        inboundLinks: [],
        id,
      } satisfies DeleteFailure);
    }
    const refRows = refIndex.get(`${concept.id}/${id}`) ?? [];
    if (refRows.length > 0) {
      // Carry each referencing entry into the EntryRef shape the blockers list renders. A branch row
      // has no permalink (the edit is unpublished), so default it to empty.
      const referencingEntries: EntryRef[] = refRows.map((row) => ({
        concept: row.concept,
        id: row.id,
        title: row.title,
        permalink: row.permalink ?? '',
      }));
      const n = referencingEntries.length;
      logRefused('entry.delete_refused', editor, concept, id, 'inbound_references', n);
      const drafts = refRows.filter((row) => row.origin.kind === 'branch');
      const { open, closed } = splitDrafts(editor, drafts);
      if (closed > 0) {
        // An entry with a closed draft goes unnamed even when its published copy also blocks, since
        // naming it beside the count would say whose draft it is.
        const drafted = new Set(drafts.map(entryName));
        const publishedOnly = refRows.map(entryName).filter((name) => !drafted.has(name));
        const named = [...new Set([...publishedOnly, ...open])];
        const total = distinctEntryCount(refRows);
        return fail(409, {
          error: closedDeleteRefusal(id, 'reference', total, named, closed),
          inboundLinks: [],
          id,
        } satisfies DeleteFailure);
      }
      return fail(409, {
        error: `Cannot delete ${id}: ${n} ${n === 1 ? 'entry references' : 'entries reference'} it.`,
        inboundLinks: referencingEntries,
        id,
      } satisfies DeleteFailure);
    }

    // When the entry was never published (absent from main), the branch delete is the whole
    // operation; main has nothing to commit, so the only honest log record is the discard of
    // the pending edits.
    const onMain = await backend.readFile(path, mainHead);
    if (onMain === null) {
      // No commit carries the head here, so check it by hand: a publish that landed meanwhile would
      // leave the entry live behind a delete that reported success.
      if ((await backend.branchHead(backend.defaultBranch)) !== mainHead) {
        return commitFailure(commitFields, new CommitConflictError(backend.defaultBranch), changed);
      }
      await backend.deleteBranch(pendingBranch(concept.id, id));
      log.info('entry.discarded', { concept: concept.id, id, editor: editor.email });
      await clearPreviewTokens(concept, id);
      throw redirect(303, `/admin/${concept.id}`);
    }

    const nextManifest = formatManifest(removeEntry(manifest, concept.id, id));
    try {
      await backend.commit(
        backend.defaultBranch,
        [
          { path, content: null },
          { path: runtime.manifestPath, content: nextManifest },
        ],
        { name: editor.displayName, email: editor.email },
        `Delete ${concept.label.toLowerCase()}: ${id}`,
        mainHead,
      );
      log.info('commit.succeeded', commitFields);
    } catch (err) {
      return commitFailure(commitFields, err, changed);
    }
    // Cascade to the pending branch only after the removal lands on main, so a commit conflict
    // keeps the unpublished edits. A straggler ref left by a failure here is idempotent and
    // recoverable (it lists as a never-published row a discard can clean up), matching
    // publish's posture, so the entry's deletion still completes.
    try {
      await backend.deleteBranch(pendingBranch(concept.id, id));
    } catch {
      // The entry is gone from main; the straggler shows as a pending row until discarded.
    }
    // The entry is gone from both main and its branch; any outstanding preview link would 404 on
    // its (branch_gone), but clearing here closes the id-reuse window instead of leaving it to
    // that natural expiry. Deliberately run for both success exits above: both delete paths route
    // through deleteEntry, the sole delete-path caller of clearPreviewTokens, so the list-initiated
    // delete (listDeleteAction) cannot bypass it.
    await clearPreviewTokens(concept, id);
    throw redirect(303, `/admin/${concept.id}`);
  }

  /**
   * Delete an entry from its editor. The id comes from the route param. The pending branch is
   *  deleted after the removal commit lands, and the entry's preview-token rows are cleared.
   */
  async function deleteAction(event: CairnEvent): Promise<ActionFailure<ContentFormFailure>> {
    const { editor, concept, id } = requireEntryFromParams(runtime, event);
    return deleteEntry(event, concept, id, editor);
  }

  /** Delete an entry from the concept list. The id comes from the form body. */
  async function listDeleteAction(event: CairnEvent): Promise<ActionFailure<ContentFormFailure>> {
    const editor = requireEditor(event);
    const concept = conceptOf(runtime, event.params);
    requireEngineAccess(runtime.access, editor, concept.id);
    const form = await event.request.formData();
    const id = String(form.get('id') ?? '');
    if (!isValidId(id)) throw error(400, 'Invalid entry id');
    return deleteEntry(event, concept, id, editor);
  }

  /**
   * Rename an entry: change its slug, move the file, and rewrite every inbound cairn token in one
   *  atomic commit, so no internal link breaks. The collision check and the inbound recompute here
   *  are the authoritative gate. Every read of main names the commit main pointed at when
   *  the rename began, and the commit lands only on that head, so a change published meanwhile refuses
   *  the rename. Refuses `fail(409)` while the entry has a pending
   *  branch, and clears the old id's preview-token rows once the rename lands.
   */
  async function renameAction(event: CairnEvent): Promise<ActionFailure<ContentFormFailure>> {
    const { editor, concept, id } = requireEntryFromParams(runtime, event);
    const backend = ctx.resolveBackend(event);

    // Pending edits on the branch are keyed to the old id; renaming underneath them would strand
    // them, so refuse until the editor publishes or discards.
    if ((await backend.branchHead(pendingBranch(concept.id, id))) !== null) {
      logRefused('entry.rename_refused', editor, concept, id, 'pending_edits');
      return fail(409, { error: 'This entry has unpublished edits. Publish or discard them, then rename.' } satisfies RenameFailure);
    }

    const form = await event.request.formData();
    const newSlug = String(form.get('slug') ?? '').trim();
    if (!isValidId(newSlug)) {
      return fail(400, { error: invalidIdMessage(concept) } satisfies RenameFailure);
    }
    const datePrefix = concept.routing.dated ? concept.datePrefix : null;
    if (concept.routing.dated && /^\d{4}-/.test(newSlug)) {
      return fail(400, { error: 'Leave the date out of the address.' } satisfies RenameFailure);
    }
    if (newSlug === slugFromId(id, datePrefix)) {
      return fail(400, { error: 'That is already the address.' } satisfies RenameFailure);
    }
    const newId = renameId(id, newSlug, datePrefix);
    const oldPath = `${concept.dir}/${filenameFromId(id)}`;
    const newPath = `${concept.dir}/${filenameFromId(newId)}`;

    const commitFields = { concept: concept.id, id: newId, editor: editor.email };
    const changed = { error: CHANGED_SINCE_OPENED } satisfies RenameFailure;
    // Read by commit id, never by branch name, for the reason deleteEntry gives.
    const mainHead = await backend.branchHead(backend.defaultBranch);
    if (mainHead === null) {
      return commitFailure(commitFields, noHead(backend), changed);
    }

    // Collision guard: refuse if a file already exists at the new path. This 409 covers two cases a
    // single readRaw cannot tell apart: a static collision with an existing entry, and a
    // concurrent-rename race where another editor renamed onto this path between load and submit.
    const clobber = await backend.readFile(newPath, mainHead);
    if (clobber !== null) {
      logRefused('entry.rename_refused', editor, concept, id, 'address_taken');
      return fail(409, { error: 'An entry with that address already exists.' } satisfies RenameFailure);
    }

    const [entryRaw, manifest] = await Promise.all([
      backend.readFile(oldPath, mainHead),
      ctx.readManifest(backend, mainHead),
    ]);
    if (entryRaw === null) throw error(404, 'Entry not found');

    // Cross-branch reference gate (fail-closed). A reference index unions main's published edges and
    // every open cairn/* branch; if it cannot be built (a transient branch read failure), refuse
    // rather than rename a still-referenced target and strand the inbound edge.
    let refIndex: Awaited<ReturnType<typeof buildReferenceIndex>>;
    try {
      refIndex = await buildReferenceIndex(backend, runtime.concepts, manifest, { strict: true });
    } catch (err) {
      logCheckFailed(editor, concept, id, 'rename', err);
      return fail(503, { error: 'Could not verify references. Try again.' } satisfies RenameFailure);
    }

    // Refuse when a THIRD-PARTY open branch holds an inbound reference (symmetric with the pending-edits
    // guard). The strict index unions main and every branch, so filter before refusing: gate
    // origin.kind === 'branch' FIRST (a published row has no .branch, so a bare branch-name compare would
    // trip on every main-side inbound and over-refuse), then exclude the entry's OWN pending branch
    // (already refused above and absent by construction here). Published (main) inbound rows are NOT
    // refused; they are repointed below.
    const ownBranch = pendingBranch(concept.id, id);
    const conflicts = splitDrafts(
      editor,
      (refIndex.get(`${concept.id}/${id}`) ?? []).filter((row) => row.origin.kind === 'branch' && row.origin.branch !== ownBranch),
    );
    if (conflicts.total > 0) {
      logRefused('entry.rename_refused', editor, concept, id, 'branch_references', conflicts.total);
      return fail(409, { error: draftsRefusal('Another editor has unpublished edits referencing this entry', conflicts) } satisfies RenameFailure);
    }

    // Pending-branch include gate (fail-closed), run after the reference fan-out above and never
    // merged into it (workerd throttles simultaneous outbound connections). Publish-all runs no
    // save guard, so renaming under a pending include would dangle it at the build.
    if (concept.id === FRAGMENTS_CONCEPT_ID) {
      let pending: EntryRef[];
      try {
        pending = await pendingIncluders(backend, runtime.concepts, id);
      } catch (err) {
        logCheckFailed(editor, concept, id, 'rename', err);
        return fail(503, { error: 'Could not verify includes. Try again.' } satisfies RenameFailure);
      }
      if (pending.length) {
        const includers = splitDrafts(editor, pending);
        logRefused('entry.rename_refused', editor, concept, id, 'branch_includes', includers.total);
        return fail(409, { error: draftsRefusal('Another editor has unpublished edits including this fragment', includers) } satisfies RenameFailure);
      }
    }

    const oldHref = formatCairnToken({ concept: concept.id, id });
    const newHref = formatCairnToken({ concept: concept.id, id: newId });

    // The moved file keeps its content, except a self-token rewrite and a self-reference rewrite.
    let movedRaw = rewriteCairnLink(entryRaw, oldHref, newHref);
    // The moved entry is excluded from inboundReferences, so it must repoint its OWN frontmatter
    // self-references (e.g. `related` listing its old id), or the re-derived row would carry the
    // old id and verifyReferences would flag a dangling edge at the deploy gate.
    for (const f of concept.fields) {
      if (f.type === 'reference' || (f.type === 'array' && f.item.type === 'reference')) {
        movedRaw = rewriteFrontmatterReference(movedRaw, f.name, id, newId);
      }
    }
    // Re-derive its manifest row from the new path so the row carries the new id and permalink by
    // construction (and the rewritten self-reference edge at the new id).
    const changes: FileChange[] = [
      { path: oldPath, content: null },
      { path: newPath, content: movedRaw },
    ];
    // The rename changes the entry's key, so the upsert preservation chokepoint cannot reach the old
    // row's first-publish stamp: read it off the old key here and carry it onto the new one. A
    // renamed entry is the same published entry at a new address, so its stamp must not reset.
    const priorPublishedAt = manifestRow(manifest, concept.id, id)?.publishedAt;
    let next = removeEntry(manifest, concept.id, id);
    const movedRow = manifestEntryFromFile(concept, { path: newPath, raw: movedRaw });
    next = upsertEntry(next, priorPublishedAt ? { ...movedRow, publishedAt: priorPublishedAt } : movedRow);

    // The path guard above sees one file. Two live routable entries on one permalink fail the build,
    // so a rename onto an address any live entry holds refuses before anything commits.
    const held = heldAddress(next, runtime.concepts, movedRow);
    if (held) {
      log.warn('rename.address_collided', {
        editor: editor.email,
        address: movedRow.permalink,
        heldByConcept: held.concept,
        heldById: held.id,
      });
      return fail(409, { error: 'An entry with that address already exists.' } satisfies RenameFailure);
    }

    // Repoint every inbound linker so its outbound edges point at the new id, both body `cairn:` links
    // and frontmatter reference fields. One entry can hold BOTH kinds at the same target, and the Git
    // Trees API resolves a duplicate path to the LAST entry, so a separate FileChange per kind would let
    // the second clobber the first. Union the two inbound sets keyed by linker PATH, read each file once
    // from the pinned head, apply every rewrite to the SAME buffer, then push ONE FileChange per path and re-derive
    // its row from the merged buffer. inboundReferences reads the committed
    // manifest, so a real inbound edge not yet recorded there is left to verifyReferences at the deploy
    // gate; third-party open-branch inbounds were already refused above, so these are main-only.
    interface InboundRepoint {
      concept: string;
      id: string;
      hasLink: boolean;
      hasInclude: boolean;
      fields: string[];
    }
    const repoints = new Map<string, InboundRepoint>();
    const linkerPathFor = (linkerConcept: ConceptDescriptor, linkerId: string): string =>
      `${linkerConcept.dir}/${filenameFromId(linkerId)}`;
    // The three loops below look like a jscpd near-dupe (same lookup-and-guard shape), but their
    // merge semantics diverge: a link or an include sets a boolean flag, a reference unions a
    // field-name set. Parameterizing the difference would need a callback per loop, which is not
    // simpler than the three short loops it would replace; left as is.
    for (const linker of inboundLinks(manifest, concept.id, id)) {
      const linkerConcept = findConcept(runtime.concepts, linker.concept);
      if (!linkerConcept) continue;
      const path = linkerPathFor(linkerConcept, linker.id);
      const existing = repoints.get(path);
      if (existing) existing.hasLink = true;
      else repoints.set(path, { concept: linker.concept, id: linker.id, hasLink: true, hasInclude: false, fields: [] });
    }
    for (const linker of inboundReferences(manifest, concept.id, id)) {
      const linkerConcept = findConcept(runtime.concepts, linker.concept);
      if (!linkerConcept) continue;
      const path = linkerPathFor(linkerConcept, linker.id);
      const existing = repoints.get(path);
      if (existing) existing.fields = [...new Set([...existing.fields, ...linker.fields])];
      else repoints.set(path, { concept: linker.concept, id: linker.id, hasLink: false, hasInclude: false, fields: linker.fields });
    }
    // A fragment id is unique across the site, so inboundIncludes only matters when the renamed
    // entry IS a fragment; gated the same way the delete guard gates its inboundIncludes call.
    if (concept.id === FRAGMENTS_CONCEPT_ID) {
      for (const includer of inboundIncludes(manifest, id)) {
        const includerConcept = findConcept(runtime.concepts, includer.concept);
        if (!includerConcept) continue;
        const path = linkerPathFor(includerConcept, includer.id);
        const existing = repoints.get(path);
        if (existing) existing.hasInclude = true;
        else repoints.set(path, { concept: includer.concept, id: includer.id, hasLink: false, hasInclude: true, fields: [] });
      }
    }
    for (const [linkerPath, repoint] of repoints) {
      const linkerConcept = findConcept(runtime.concepts, repoint.concept);
      if (!linkerConcept) continue;
      let linkerRaw = await backend.readFile(linkerPath, mainHead);
      if (linkerRaw === null) continue;
      if (repoint.hasLink) linkerRaw = rewriteCairnLink(linkerRaw, oldHref, newHref);
      if (repoint.hasInclude) linkerRaw = rewriteIncludeDirective(linkerRaw, id, newId);
      for (const field of repoint.fields) {
        linkerRaw = rewriteFrontmatterReference(linkerRaw, field, id, newId);
      }
      changes.push({ path: linkerPath, content: linkerRaw });
      next = upsertEntry(next, manifestEntryFromFile(linkerConcept, { path: linkerPath, raw: linkerRaw }));
    }

    changes.push({ path: runtime.manifestPath, content: formatManifest(next) });

    try {
      await backend.commit(
        backend.defaultBranch,
        changes,
        { name: editor.displayName, email: editor.email },
        `Rename ${concept.label.toLowerCase()}: ${id} to ${newId}`,
        mainHead,
      );
      log.info('commit.succeeded', commitFields);
    } catch (err) {
      return commitFailure(commitFields, err, changed);
    }
    // Keyed to the OLD id: renaming refuses above while a pending branch exists, so a live preview
    // link for this entry (if any survived an earlier discard/publish's cleanup) would now
    // resolve to whatever NEW draft later reuses the old id, an id-reuse collision closed here.
    await clearPreviewTokens(concept, id);
    throw redirect(303, `/admin/${concept.id}/${newId}?renamed=1`);
  }

  return {
    deleteAction,
    listDeleteAction,
    renameAction,
  };
}
