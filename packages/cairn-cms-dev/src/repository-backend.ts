// The dev backend's 'repository' content mode: a conforming `Backend` whose every branch is an
// in-memory overlay over the site's working tree. A read answers the overlay first and the disk
// second, so the dev admin lists the developer's real entries; a commit writes only the overlay, so
// nothing reaches disk and a restart drops every edit. The fixtures backend in fake-github.ts keeps
// the seeded in-memory repo this mode replaces for a real site.
import type { Backend, FileChange, RepoFile } from '@glw907/cairn-cms';
import { branchMethods, guardCommit, logCommit, readAtCommit, type BranchState } from './branch-log.js';

/** One branch's writes: a path to its new content, or to `null` for a delete or a rename's old path. */
type Overlay = Map<string, string | null>;

/** The disk error codes that mean the path holds no readable file. */
const ABSENT = new Set(['ENOENT', 'ENOTDIR', 'EISDIR']);

/**
 * Build the repository-mode `Backend` over the working tree at `root`. The overlay lives in this
 * closure, so one backend is one dev session: construct it once per handle, never per request.
 * `node:fs` loads on first read, so importing this
 * module costs nothing under a bundler that never reaches a read.
 * @param root - the working-tree directory every repo path resolves against, normally `process.cwd()`.
 * @returns a {@link Backend} marked `ephemeral`, with `main` as its default branch.
 */
export function createRepositoryBackend(root: string): Backend {
  let seq = 0;
  const nextSha = () => `repo-sha-${++seq}`;
  const state: BranchState<string | null> = {
    branches: new Map<string, Overlay>([['main', new Map()]]),
    heads: new Map([['main', nextSha()]]),
    log: [],
    nextSha,
  };

  /** Resolve a repo path against the root, refusing one that escapes it. */
  async function onDisk(path: string): Promise<string> {
    const { resolve, sep } = await import('node:path');
    const base = resolve(root);
    const absolute = resolve(base, path);
    if (absolute !== base && !absolute.startsWith(base + sep)) {
      throw new Error(`cairn dev backend: "${path}" resolves outside the working tree`);
    }
    return absolute;
  }

  async function diskRead(path: string): Promise<string | null> {
    const { readFile } = await import('node:fs/promises');
    try {
      return await readFile(await onDisk(path), 'utf8');
    } catch (error) {
      if (ABSENT.has((error as NodeJS.ErrnoException).code ?? '')) return null;
      throw error;
    }
  }

  async function diskNames(dir: string): Promise<string[]> {
    const { readdir } = await import('node:fs/promises');
    try {
      const entries = await readdir(await onDisk(dir), { withFileTypes: true });
      return entries.filter((entry) => entry.isFile()).map((entry) => entry.name);
    } catch (error) {
      if (ABSENT.has((error as NodeJS.ErrnoException).code ?? '')) return [];
      throw error;
    }
  }

  return {
    defaultBranch: 'main',
    ephemeral: true,

    async readFile(path, ref) {
      const overlay = state.branches.get(ref);
      if (overlay) return overlay.has(path) ? (overlay.get(path) ?? null) : diskRead(path);
      // `ref` may name a recorded commit sha rather than a live branch (a revert's target read).
      return readAtCommit(state, path, ref);
    },

    async readEntries(dir, ref): Promise<RepoFile[]> {
      const overlay = state.branches.get(ref);
      if (!overlay) return [];
      const clean = dir.replace(/^\/+|\/+$/g, '');
      const prefix = `${clean}/`;
      const names = new Set((await diskNames(clean)).filter((name) => name.endsWith('.md')));
      for (const [path, content] of overlay) {
        if (!path.startsWith(prefix) || !path.endsWith('.md')) continue;
        const name = path.slice(prefix.length);
        if (name.includes('/')) continue;
        if (content === null) names.delete(name);
        else names.add(name);
      }
      return [...names]
        .map((name) => ({ id: name.replace(/\.md$/, ''), name, path: `${prefix}${name}` }))
        .sort((a, b) => b.id.localeCompare(a.id));
    },

    ...branchMethods(state),

    async commit(branch, changes: FileChange[], author, _message, expectedHead) {
      guardCommit(state, branch, changes, expectedHead);
      const overlay = state.branches.get(branch) ?? new Map<string, string | null>();
      state.branches.set(branch, overlay);
      for (const change of changes) overlay.set(change.path, change.content);
      return logCommit(state, branch, changes, author);
    },
  };
}
