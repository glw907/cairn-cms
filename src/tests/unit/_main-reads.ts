// Two probes for the actions that commit to main on the head they read: which refs their content
// reads of main named, and what they do when main has no readable head.
import type { Backend } from '../../lib/github/backend.js';
import type { GithubDouble } from './_github-double.js';
import { backend } from './_content-harness.js';

/** Each distinct ref the recorded contents reads named, leaving out the pending `cairn/*` branches. */
export function mainReadRefs(gh: GithubDouble): string[] {
  const refs = gh.calls
    .filter((call) => call.method === 'GET' && call.url.includes('/contents/'))
    .map((call) => new URL(call.url).searchParams.get('ref') ?? 'main');
  return [...new Set(refs)].filter((ref) => !ref.startsWith('cairn/'));
}

/** A backend whose default branch has no readable head and which records every commit target. */
export function headlessBackend(): { backend: Backend; commits: string[] } {
  const commits: string[] = [];
  return {
    commits,
    backend: {
      ...backend,
      branchHead: (branch) => (branch === 'main' ? Promise.resolve(null) : backend.branchHead(branch)),
      commit: (branch, ...rest) => {
        commits.push(branch);
        return backend.commit(branch, ...rest);
      },
    },
  };
}
