// cairn-cms: the repository secret GitHub's workflow deploys with. GitHub takes a secret's value only in
// a libsodium sealed box, made with the repository's public key, so the value never leaves this module in
// the clear. The package is large and only setup needs it, so it's loaded when a value is sealed.
import { githubHeaders } from '../../../github/http.js';
import type { ProviderRequest } from '../http.js';
import { refuse } from './app.js';

/** What a secret is stored with. */
export interface SecretOptions {
  /** The repository's full name, `owner/name`. */
  readonly repository: string;
  /** The name a workflow reads the secret by. */
  readonly name: string;
  readonly value: string;
  /** An installation token that can write the repository's secrets. */
  readonly token: string;
}

/** Seals a value so that only the holder of the private key can open it. Returns nothing for a key that can't seal. */
async function seal(value: string, publicKey: string): Promise<string | undefined> {
  // The package's types also declare the functions as named exports, but only the default export has them.
  const { default: sodium } = await import('libsodium-wrappers');
  await sodium.ready;
  try {
    return Buffer.from(sodium.crypto_box_seal(value, Buffer.from(publicKey, 'base64'))).toString('base64');
  } catch {
    return undefined;
  }
}

/**
 * Stores a secret in a repository, in place of one with the same name.
 * @param client - the client for GitHub's API
 * @param options - the repository, the secret, and the token to store it with
 * @throws CairnError `setup.provider-refused` for an answer setup can't use, and
 *  `setup.provider-unreachable` for none
 */
export async function storeSecret(client: ProviderRequest, options: SecretOptions): Promise<void> {
  const { repository, name, value, token } = options;
  const headers = githubHeaders(token);
  const path = `/repos/${repository}/actions/secrets`;

  const answer = await client('GET', `${path}/public-key`, { headers });
  const { key, key_id: keyId } = (answer.json ?? {}) as Record<string, unknown>;
  const usable = answer.status === 200 && typeof key === 'string' && typeof keyId === 'string';
  const sealed = usable ? await seal(value, key) : undefined;
  if (sealed === undefined) throw refuse(`send the public key that encrypts secrets for ${repository}`, answer);

  const stored = await client('PUT', `${path}/${name}`, { headers, body: { encrypted_value: sealed, key_id: keyId } });
  // GitHub answers 201 for a new secret and 204 for one it replaced.
  if (stored.status !== 201 && stored.status !== 204) throw refuse(`store the secret ${name} in ${repository}`, stored);
}
