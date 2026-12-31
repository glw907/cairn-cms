// cairn-cms: repo reads and the commit, over the GitHub REST API. Listing a concept
// directory uses the Git Trees API (the contents API silently truncates at 1,000
// entries); a single-file read uses the contents API. An optional token lifts reads to
// the authenticated rate limit and unlocks private repos; ecnordic's repo is public, 907's
// is not.
import { idFromFilename } from '../content/ids.js';
import { API, gitUrl, githubHeaders } from './http.js';
import { branchHeadSha } from './branches.js';
import { CairnError } from '../diagnostics/error.js';
import { CommitConflictError } from './types.js';
import type { BackendCommit, CommitAuthor, RepoFile, RepoRef } from './types.js';

/** The recursive Git Trees API URL for the configured branch. */
export function treeUrl(repo: RepoRef): string {
  return `${API}/repos/${repo.owner}/${repo.repo}/git/trees/${encodeURIComponent(repo.branch)}?recursive=1`;
}

/** A Git Trees API entry: a full repo path and whether it is a blob or a subtree. */
interface TreeEntry {
  path: string;
  type: string;
}

/** The basename of a repo path: the segment after the last slash. */
function basename(path: string): string {
  return path.slice(path.lastIndexOf('/') + 1);
}

/**
 * Markdown files directly in `dir`, newest id first. Tree entries carry full repo paths, so
 * the directory prefix is stripped to a basename before deriving the id. Nested files, non
 * markdown, and other directories are dropped.
 */
export function markdownFilesIn(dir: string, tree: TreeEntry[]): RepoFile[] {
  const clean = dir.replace(/^\/+|\/+$/g, '');
  const prefix = `${clean}/`;
  return tree
    .filter((entry) => entry.type === 'blob' && entry.path.startsWith(prefix) && entry.path.endsWith('.md'))
    .filter((entry) => !entry.path.slice(prefix.length).includes('/'))
    .map((entry) => {
      const name = basename(entry.path);
      return { id: idFromFilename(name), name, path: entry.path };
    })
    .sort((a, b) => b.id.localeCompare(a.id));
}

/**
 * List the markdown files in a concept directory through the Git Trees API. A truncated tree
 * (GitHub caps the recursive listing near 100,000 entries) throws rather than returning a
 * silent partial list; a concept directory sits far below that, and sharding is deferred
 * until one approaches it.
 */
export async function listMarkdown(repo: RepoRef, dir: string, token?: string): Promise<RepoFile[]> {
  const res = await fetch(treeUrl(repo), { headers: githubHeaders(token) });
  if (!res.ok) throw new CairnError('github.request-failed', { message: `GitHub tree ${repo.branch} failed: ${res.status}` });
  const body = (await res.json()) as { tree: TreeEntry[]; truncated: boolean };
  if (body.truncated) throw new CairnError('github.request-failed', { message: `GitHub tree ${repo.branch} is truncated; ${dir} exceeds the listing cap` });
  return markdownFilesIn(dir, body.tree);
}

/** The contents-API URL for a repo path, pinned to the configured branch. */
export function contentsUrl(repo: RepoRef, path: string): string {
  const clean = path.replace(/^\/+|\/+$/g, '');
  return `${API}/repos/${repo.owner}/${repo.repo}/contents/${clean}?ref=${encodeURIComponent(repo.branch)}`;
}

/** A full commit id, as opposed to a branch name, in the ref a read names. */
const COMMIT_ID = /^[0-9a-f]{40}$/;

/**
 * Fetch a file's raw markdown, or null if it does not exist. The contents API caps a raw
 * read at 1 MB; a concept's files sit far below that, and sharding is deferred until one
 * approaches it. When `repo.branch` holds a full commit id, a commit GitHub can't find throws
 * `github.request-failed`; a branch that is gone still reads as null.
 */
export async function readRaw(repo: RepoRef, path: string, token?: string): Promise<string | null> {
  const res = await fetch(contentsUrl(repo, path), { headers: githubHeaders(token, { accept: 'application/vnd.github.raw' }) });
  if (res.status === 404) {
    // GitHub also answers 404 for a commit it can't find. Taken for a missing file, that would let a
    // write commit an emptied manifest, so only its plain "Not Found" counts at a commit id.
    if (COMMIT_ID.test(repo.branch) && !(await res.text()).includes('Not Found')) {
      throw new CairnError('github.request-failed', { message: `GitHub read ${path} failed: no commit ${repo.branch}` });
    }
    if (!res.bodyUsed) await res.body?.cancel();
    return null;
  }
  if (!res.ok) throw new CairnError('github.request-failed', { message: `GitHub read ${path} failed: ${res.status}` });
  return res.text();
}

/**
 * The commits-API URL for a path filter at `ref`, capped at `limit + 1` so the caller can set a
 * truncation flag from one request without a second read.
 */
export function commitsUrl(repo: RepoRef, path: string, ref: string, limit: number): string {
  const clean = path.replace(/^\/+|\/+$/g, '');
  const params = new URLSearchParams({ path: clean, sha: ref, per_page: String(limit + 1) });
  return `${API}/repos/${repo.owner}/${repo.repo}/commits?${params.toString()}`;
}

/**
 * The commits-API entry shape this package reads: the commit sha and its author/committer
 * trailers. GitHub's schema types both trailers nullable (an odd, rare row with no recorded
 * author or committer), so the mapping below degrades rather than reading through a null.
 */
interface CommitLogEntry {
  sha: string;
  commit: {
    author: { name: string; email: string } | null;
    committer: { date: string } | null;
  };
}

/**
 * Fetch a file's commit history through the commits API's path filter, newest first (GitHub's
 * order), one request capped at `limit + 1` entries. A 404 or an empty log returns `[]`, never
 * throws: an entry with no publish history is a state, not a failure to report.
 *
 * Field mapping is deliberate: the author comes from the commit's author trailer
 * (`commit.author`), almost always present and never the top-level `author` (the matched GitHub
 * account, null for a magic-link editor, the common case); the date is `commit.committer.date`,
 * when the commit actually landed on `ref`. A null trailer degrades to an empty name, email, or
 * date rather than throwing; `commitEditorName` (content-routes-shared.ts) further degrades an
 * empty name and email to "unknown" for display.
 */
export async function fetchCommitLog(
  repo: RepoRef,
  path: string,
  ref: string,
  limit: number,
  token?: string,
): Promise<BackendCommit[]> {
  const res = await fetch(commitsUrl(repo, path, ref, limit), {
    headers: githubHeaders(token),
  });
  if (res.status === 404) {
    await res.body?.cancel();
    return [];
  }
  if (!res.ok) throw new CairnError('github.request-failed', { message: `GitHub commits ${path} failed: ${res.status} ${await res.text()}` });
  const body = (await res.json()) as CommitLogEntry[];
  return body.map((entry) => ({
    ref: entry.sha,
    author: { name: entry.commit.author?.name ?? '', email: entry.commit.author?.email ?? '' },
    date: entry.commit.committer?.date ?? '',
  }));
}

/**
 * A path change for an atomic commit: write `content`, or delete the path when `content` is null.
 * @public
 */
export interface FileChange {
  path: string;
  content: string | null;
}

/** A Git Trees API change entry: a blob written from raw content, or a `sha: null` delete. */
interface TreeChange {
  path: string;
  mode: '100644';
  type: 'blob';
  content?: string;
  sha?: null;
}

/**
 * The configured branch's head commit sha. A missing branch is a refused read here, since a commit
 * needs a parent, so the 404 throws with no response body and any other refusal carries GitHub's.
 */
async function requireHead(repo: RepoRef, token: string): Promise<string> {
  const head = await branchHeadSha(repo, repo.branch, token);
  if (head === null) throw new CairnError('github.request-failed', { message: `GitHub ref ${repo.branch} failed: 404` });
  return head;
}

/** The base tree sha of a commit. */
async function commitTreeSha(repo: RepoRef, commitSha: string, token: string): Promise<string> {
  const res = await fetch(gitUrl(repo, `commits/${commitSha}`), {
    headers: githubHeaders(token),
  });
  if (!res.ok) throw new CairnError('github.request-failed', { message: `GitHub commit ${commitSha} failed: ${res.status}` });
  return ((await res.json()) as { tree: { sha: string } }).tree.sha;
}

/** Map file changes to Git Trees API entries, encoding a null content as a delete. */
function treeChanges(changes: FileChange[]): TreeChange[] {
  return changes.map((c) =>
    c.content === null
      ? { path: c.path, mode: '100644', type: 'blob', sha: null }
      : { path: c.path, mode: '100644', type: 'blob', content: c.content },
  );
}

/** Retries after the initial attempt when the branch moves under an atomic commit. */
const COMMIT_RETRIES = 3;

/**
 * Build a tree on `parent`'s tree, create the commit, and PATCH the branch ref to it. Returns the
 * new commit sha, or null when the ref PATCH is a non-fast-forward (the head moved). A tree-create
 * 422 (an unprocessable delete) becomes a `CommitConflictError`, and any other non-fast-forward
 * detail is left to the caller to map.
 */
async function commitOnTree(
  repo: RepoRef,
  parent: string,
  tree: TreeChange[],
  opts: { message: string; author: CommitAuthor },
  token: string,
): Promise<{ sha: string } | { conflict: true }> {
  const baseTree = await commitTreeSha(repo, parent, token);

  const treeRes = await fetch(gitUrl(repo, 'trees'), {
    method: 'POST',
    headers: githubHeaders(token, { json: true }),
    body: JSON.stringify({ base_tree: baseTree, tree }),
  });
  if (!treeRes.ok) {
    // A 422 means an entry is unprocessable against the base tree, which a delete of an
    // already-removed path produces (a concurrent delete or rename got there first). Treat it as
    // the same non-fast-forward conflict the ref PATCH surfaces, so the caller fails safe with the
    // reload-and-retry path instead of a raw 500.
    if (treeRes.status === 422) throw new CommitConflictError(`${repo.branch} (tree create)`);
    throw new CairnError('github.request-failed', { message: `GitHub tree create failed: ${treeRes.status} ${await treeRes.text()}` });
  }
  const newTree = ((await treeRes.json()) as { sha: string }).sha;

  const commitRes = await fetch(gitUrl(repo, 'commits'), {
    method: 'POST',
    headers: githubHeaders(token, { json: true }),
    body: JSON.stringify({ message: opts.message, tree: newTree, parents: [parent], author: opts.author }),
  });
  if (!commitRes.ok) throw new CairnError('github.request-failed', { message: `GitHub commit create failed: ${commitRes.status} ${await commitRes.text()}` });
  const newCommit = ((await commitRes.json()) as { sha: string }).sha;

  const refRes = await fetch(gitUrl(repo, `refs/heads/${encodeURIComponent(repo.branch)}`), {
    method: 'PATCH',
    headers: githubHeaders(token, { json: true }),
    body: JSON.stringify({ sha: newCommit, force: false }),
  });
  if (refRes.ok) return { sha: newCommit };
  // A non-fast-forward means the branch moved; the caller decides whether to retry or fail closed.
  // Any other failure is not a race, so surface it.
  if (refRes.status !== 422) throw new CairnError('github.request-failed', { message: `GitHub ref update failed: ${refRes.status} ${await refRes.text()}` });
  return { conflict: true };
}

/** Fail-closed commit on a known head: a non-fast-forward becomes a `CommitConflictError`. */
async function commitOnHead(
  repo: RepoRef,
  head: string,
  tree: TreeChange[],
  opts: { message: string; author: CommitAuthor },
  token: string,
): Promise<string> {
  const result = await commitOnTree(repo, head, tree, opts, token);
  if ('conflict' in result) throw new CommitConflictError(`${repo.branch} (head moved)`);
  return result.sha;
}

/**
 * Commit several path changes in one commit over the Git Data API. The author is the editor; the
 * committer is omitted, so GitHub attributes the commit to the App. Returns the new commit sha.
 * Builds the new tree on the current head's tree, so paths not named here are preserved.
 *
 * Caller preconditions this layer cannot enforce (the save and lifecycle paths must): every
 * `path` is confined to the site's content directories (the App token can write anywhere in the
 * repo), and `author` is derived from the verified server-side session, never request input; under
 * identity mode the guard uses the roster row's displayName when it is set, and otherwise the
 * site's identity resolver's advisory one, trimmed and capped at 120 characters.
 *
 * An empty change set is rejected, since it would otherwise push an empty commit that triggers a
 * site redeploy for no content change.
 *
 * When `expectedHead` is supplied the commit is fail-closed: it makes a single attempt with no
 * retry, throws a `CommitConflictError` when the branch head is not `expectedHead` (a concurrent
 * commit landed), and otherwise commits onto that head. A write to the default branch, which
 * triggers a deploy, passes the head it read so a same-branch race surfaces the editor's reload
 * prompt rather than a silent last-writer-wins. Omitting it keeps the head-merge retry, which a save
 * to an entry's pending branch relies on.
 */
export async function commitFiles(
  repo: RepoRef,
  changes: FileChange[],
  opts: { message: string; author: CommitAuthor },
  token: string,
  expectedHead?: string,
): Promise<string> {
  if (changes.length === 0) throw new Error('cairn: commitFiles: no changes to commit');
  const tree = treeChanges(changes);
  if (expectedHead !== undefined) {
    const head = await requireHead(repo, token);
    if (head !== expectedHead) throw new CommitConflictError(`${repo.branch} (head moved)`);
    return commitOnHead(repo, head, tree, opts, token);
  }
  for (let attempt = 0; attempt <= COMMIT_RETRIES; attempt++) {
    const parent = await requireHead(repo, token);
    const result = await commitOnTree(repo, parent, tree, opts, token);
    // A non-fast-forward means the branch moved; retry on the new head so a concurrent commit
    // is preserved.
    if ('sha' in result) return result.sha;
  }
  throw new CommitConflictError(`${repo.branch} (atomic commit)`);
}
