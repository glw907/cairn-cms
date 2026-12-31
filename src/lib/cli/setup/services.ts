// cairn-cms: what every run of setup works with outside its own process, whether it draws screens or makes a plan:
// where the services are, a runner for `cf`, a browser, and the scrubber that keeps the run's secrets off both.
import { createOpener, type Opener } from './browser.js';
import { listDomains, type Domain } from './cloudflare/resources.js';
import { createCfRunner, credentialSource, type CfCallOptions, type CfRunner } from './cloudflare/run.js';
import { checkSuppliedToken } from './cloudflare/session.js';
import { createScrubber, type Scrubber } from './scrub.js';
import type { DeployEndpoints } from './steps-deploy.js';

/** Where setup reaches the services, and the programs it starts. Only a test gives another one than the default. */
export interface LiveEndpoints extends DeployEndpoints {
  /** The script to run in place of the engine's own `cf`. */
  readonly cf?: string;
  /** The program that opens a file in the browser, in place of the platform's own. */
  readonly opener?: string;
}

const ENDPOINTS: LiveEndpoints = {
  api: 'https://api.github.com',
  web: 'https://github.com',
  remoteBase: 'https://github.com',
  lookupUrl: 'https://1.1.1.1/dns-query',
};

/** What one run reaches the services with. */
export interface Services {
  readonly endpoints: LiveEndpoints;
  /** Holds the supplied Cloudflare token from the start, and each secret the run meets once it's added. */
  readonly scrubber: Scrubber;
  readonly opener: Opener;
  /** Makes a runner for `cf`, in the account once it's chosen. */
  readonly createRunner: (accountId?: string) => CfRunner;
}

/** Makes what a run in a folder reaches the services with. The run closes the opener. */
export function createServices(root: string, env: NodeJS.ProcessEnv, endpoints = ENDPOINTS): Services {
  const source = credentialSource(env);
  const scrubber = createScrubber();
  if (source.kind === 'token') scrubber.add(source.token);
  return {
    endpoints,
    scrubber,
    opener: createOpener(root, endpoints.opener),
    createRunner: (accountId) => createCfRunner({ source, scrub: scrubber.scrub, binary: endpoints.cf, accountId }),
  };
}

/**
 * Lists the domains of the chosen account. A supplied token is checked there first, since `cf` can't check it
 * before one of several accounts is chosen.
 * @throws CairnError as `checkSuppliedToken` and `listDomains` do
 */
export async function listAccountDomains(runner: CfRunner, accountId: string, call: CfCallOptions): Promise<Domain[]> {
  if (runner.source === 'token') await checkSuppliedToken(runner, call);
  return listDomains(runner, accountId, call);
}
