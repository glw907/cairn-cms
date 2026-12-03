import { describe, it, expect, vi, afterEach } from 'vitest';
import { createGithubApp } from '../../lib/github/backend.js';
import { cachedInstallationToken } from '../../lib/github/signing.js';
import { CairnError } from '../../lib/diagnostics/error.js';
import type { AppCredentials } from '../../lib/github/types.js';

// The signer's cache is replaced, so connect's token getter hands its credentials to a spy and no
// test reaches the network.
vi.mock('../../lib/github/signing.js', () => ({ cachedInstallationToken: vi.fn(async () => 'tok') }));

const provider = createGithubApp({
  owner: 'glw907',
  repo: 'site',
  branch: 'main',
  appId: '3847496',
  installationId: '135372268',
});

/** Run connect's token getter once, through a branch read whose fetch is stubbed. */
async function credentialsFor(env: Record<string, string>): Promise<AppCredentials> {
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 404 }));
  await provider.connect(env).branchHead('main');
  return vi.mocked(cachedInstallationToken).mock.calls[0][0];
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.mocked(cachedInstallationToken).mockClear();
});

describe('createGithubApp connect credentials', () => {
  it('assembles AppCredentials from the App identity and the key secret', async () => {
    const creds = await credentialsFor({ GITHUB_APP_PRIVATE_KEY_B64: 'a2V5' });
    expect(creds).toEqual({ appId: '3847496', installationId: '135372268', repo: 'site', privateKeyB64: 'a2V5' });
  });

  it('throws a named error when the key secret is unset', async () => {
    await expect(credentialsFor({})).rejects.toThrow(/GITHUB_APP_PRIVATE_KEY_B64/);
  });

  it('names the registered GitHub App condition on the missing-secret throw', async () => {
    let thrown: unknown;
    try {
      await credentialsFor({});
    } catch (err) {
      thrown = err;
    }
    expect(thrown).toBeInstanceOf(CairnError);
    expect((thrown as CairnError).conditionId).toBe('github.app-unreachable');
  });
});
