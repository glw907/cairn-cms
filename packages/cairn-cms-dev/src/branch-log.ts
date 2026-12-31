// The branch and commit bookkeeping the two in-memory dev backends share: the fixtures backend in
// fake-github.ts and the repository backend in repository-backend.ts. Both keep a map of branches,
// a head sha per branch, and a log of every commit, and both must answer the history, branch, and
// stale-head calls the way the live GitHub backend does, so the rules live here once.
import type { Backend, CommitAuthor, FileChange } from '@glw907/cairn-cms';
import { BranchExistsError, CommitConflictError } from '@glw907/cairn-cms';

/**
 * One committed change, kept so `listCommits` can answer a path-filtered history query newest
 * first, the shape the GitHub commits API's path filter returns. `contentByPath` lets `readFile`
 * replay a past commit when `ref` names a recorded sha rather than a live branch (a revert's target
 * read), as the GitHub contents API's `?ref=<sha>` form does.
 */
interface LoggedCommit {
  branch: string;
  paths: string[];
  ref: string;
  author: CommitAuthor;
  date: string;
  /** Each changed path's new content at this commit, `null` for a delete. */
  contentByPath: Record<string, string | null>;
}

/** The state one dev backend keeps: its branches' file maps, their heads, and its commit log. */
export interface BranchState<T> {
  branches: Map<string, Map<string, T>>;
  heads: Map<string, string>;
  log: LoggedCommit[];
  nextSha: () => string;
}

/**
 * Refuse a commit the live backend would refuse. An empty change set is a programming error, as in
 * the real `commitFiles`. A stale `expectedHead` throws the `CommitConflictError` the engine's
 * writes to the default branch match.
 */
export function guardCommit<T>(
  state: BranchState<T>,
  branch: string,
  changes: FileChange[],
  expectedHead: string | undefined
): void {
  if (changes.length === 0) throw new Error('cairn: commitFiles: no changes to commit');
  if (expectedHead !== undefined && state.heads.get(branch) !== expectedHead) {
    throw new CommitConflictError(`${branch} (head moved)`);
  }
}

/** Move the branch to a new head and log the commit. Returns the new head sha. */
export function logCommit<T>(
  state: BranchState<T>,
  branch: string,
  changes: FileChange[],
  author: CommitAuthor
): string {
  const sha = state.nextSha();
  state.heads.set(branch, sha);
  const contentByPath: Record<string, string | null> = {};
  for (const change of changes) contentByPath[change.path] = change.content;
  state.log.push({
    branch,
    paths: changes.map((change) => change.path),
    ref: sha,
    author,
    date: new Date().toISOString(),
    contentByPath,
  });
  return sha;
}

/**
 * The live file map `ref` names: a branch by name, or the branch whose head is that commit sha. The
 * engine's delete and rename read main by its head's sha, and a head that no logged commit made (the
 * seed, a new branch) can be read no other way.
 */
export function treeAt<T>(state: BranchState<T>, ref: string): Map<string, T> | undefined {
  const named = state.branches.get(ref);
  if (named) return named;
  for (const [branch, head] of state.heads) if (head === ref) return state.branches.get(branch);
  return undefined;
}

/** A path's content at a recorded commit sha, or null when no logged commit at `ref` touched it. */
export function readAtCommit<T>(state: BranchState<T>, path: string, ref: string): string | null {
  const historical = state.log.find((entry) => entry.ref === ref && entry.paths.includes(path));
  return historical ? (historical.contentByPath[path] ?? null) : null;
}

/** The `Backend` methods that read and move branches, answered from `state`. */
export function branchMethods<T>(
  state: BranchState<T>
): Pick<Backend, 'branchHead' | 'listBranches' | 'listCommits' | 'createBranch' | 'deleteBranch'> {
  return {
    async branchHead(branch) {
      return state.heads.get(branch) ?? null;
    },

    async listBranches(prefix) {
      return [...state.branches.keys()].filter((name) => name.startsWith(prefix)).sort();
    },

    async listCommits(path, ref, limit) {
      // filter() already copies, so reverse() rewrites that copy, never the shared log.
      return state.log
        .filter((entry) => entry.branch === ref && entry.paths.includes(path))
        .reverse()
        .slice(0, limit + 1)
        .map((entry) => ({ ref: entry.ref, author: entry.author, date: entry.date }));
    },

    async createBranch(name, fromBranch) {
      // A real ref-create POST is create-only: an existing name answers 422, which the live
      // backend maps to BranchExistsError. Overwriting instead would let a revert or a raced save
      // destroy another editor's draft.
      if (state.branches.has(name)) throw new BranchExistsError(name);
      const source = state.branches.get(fromBranch);
      if (!source) throw new CommitConflictError(`${fromBranch} (unreadable source)`);
      state.branches.set(name, new Map(source));
      const sha = state.nextSha();
      state.heads.set(name, sha);
      return sha;
    },

    async deleteBranch(name) {
      state.branches.delete(name);
      state.heads.delete(name);
    },
  };
}
