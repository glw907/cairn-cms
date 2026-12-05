// The request setup every GitHub transport in this directory shares: the API origin, the
// headers, and the Git Data URL shape. A failure's next step is the `github.request-failed`
// condition's remedy, which `CairnError` appends.
import type { RepoRef } from './types.js';

/** The GitHub REST API origin every transport in this directory calls. */
export const API = 'https://api.github.com';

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
