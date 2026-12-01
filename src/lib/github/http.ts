// The request setup every GitHub transport in this directory shares: the API origin, the
// headers, the Git Data URL shape, and the next step a failure message appends.
import type { RepoRef } from './types.js';

/** The GitHub REST API origin every transport in this directory calls. */
export const API = 'https://api.github.com';

/**
 * The owner-facing next step appended to a GitHub failure. Conditional so it holds for every
 * status: a one-off failure needs nothing, a repeating one points at the install, then GitHub.
 */
export const GITHUB_NEXT_STEP =
  "If this keeps happening, check the GitHub App's install on the repo, then GitHub's status page. A 403 or 429 can be a rate limit.";

/**
 * The headers every GitHub API call sends: the pinned API version and a `User-Agent`, plus a JSON
 * `Content-Type` for a call that sends a JSON body. Any token passed, even an empty one, goes out
 * as a bearer token, so a broken mint fails on auth instead of reading as anonymous. Only an
 * omitted token makes an anonymous call.
 */
export function githubHeaders(
  token?: string,
  { accept = 'application/vnd.github+json', json = false }: { accept?: string; json?: boolean } = {},
): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: accept,
    'User-Agent': 'cairn-cms',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (token !== undefined) headers.Authorization = `Bearer ${token}`;
  if (json) headers['Content-Type'] = 'application/json';
  return headers;
}

/** A Git Data API URL under the repo's `git/` namespace. */
export function gitUrl(repo: RepoRef, suffix: string): string {
  return `${API}/repos/${repo.owner}/${repo.repo}/git/${suffix}`;
}
