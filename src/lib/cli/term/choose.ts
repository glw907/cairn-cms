// cairn-cms: setup's questions about where the site lives: the Cloudflare account, the domain, and the site's
// address. They are one sequence, so Escape goes back among them and never to the sign-in before them. The caller's
// functions do the lookups.
import type { Look } from './look.js';
import { createChoiceQuestion, createTextQuestion } from './questions.js';
import { createStep, runSequence, type DraftWork, type Step } from './sequence.js';
import type { Result, Terminal } from './terminal.js';

/** An account the signed-in person belongs to. */
export interface CloudflareAccount {
  readonly id: string;
  readonly name: string;
}

/** Where the site will live. An account with no active domain ends the questions without one. */
export type AccountChoice =
  | { readonly account: CloudflareAccount; readonly domain: string; readonly address: string }
  | { readonly account: CloudflareAccount; readonly domain?: undefined };

/** What the questions offer, and the lookups behind them. A rejected lookup rejects the screen. */
export interface ChooseOptions {
  /** One or more accounts. A single one is taken without a question. */
  readonly accounts: readonly CloudflareAccount[];
  /** Lists the account's active domains. */
  listDomains(account: CloudflareAccount, signal: AbortSignal): Promise<readonly string[]>;
  /** Looks for a DNS record that already uses an address. */
  checkAddress(
    choice: { readonly account: CloudflareAccount; readonly domain: string; readonly address: string },
    signal: AbortSignal,
  ): Promise<'free' | 'in-use'>;
}

/** The answers so far, and what the lookups found for them. */
interface ChooseDraft {
  readonly account?: CloudflareAccount;
  readonly domains?: readonly string[];
  readonly domain?: string;
  readonly address?: string;
  readonly isFree?: boolean;
  /** The last address that was refused because it's in use. */
  readonly taken?: string;
}

/** One or more names in front of the domain, each with its period. */
const NAMES = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+$/;

/** Asks for the account, the domain, and the address, until the address is free or the person stops. */
export function showChoose(terminal: Terminal, options: ChooseOptions): Promise<Result<AccountChoice>> {
  const { accounts } = options;
  return runSequence<ChooseDraft, AccountChoice>(terminal, {
    title: 'Choose a domain',
    stage: 'Accounts',
    isLater: true,
    initial: accounts.length === 1 ? { account: accounts[0] } : {},
    listSteps: (draft) => [
      createAccountStep(terminal.look, accounts, draft),
      createDomainStep(terminal.look, draft),
      createAddressStep(terminal.look, draft),
    ],
    findWork: (draft) => findLookup(draft, options),
    // The sequence ends once every question it could ask has its answer.
    finish: ({ account, domain, address }) => ({ account, domain, address }) as AccountChoice,
  });
}

/** Finds the lookup that the last answer calls for. */
function findLookup(draft: ChooseDraft, { listDomains, checkAddress }: ChooseOptions): DraftWork<ChooseDraft> | undefined {
  const { account, domains, domain, address, isFree } = draft;
  if (account && !domains) {
    return {
      words: 'Looking for active domains in this account.',
      run: async (signal) => ({ ...draft, domains: await listDomains(account, signal) }),
    };
  }
  if (!account || domain === undefined || address === undefined || isFree) return undefined;
  return {
    words: 'Checking the address.',
    async run(signal) {
      const found = await checkAddress({ account, domain, address }, signal);
      return found === 'free' ? { ...draft, isFree: true } : { ...draft, address: undefined, taken: address };
    },
  };
}

function createAccountStep(look: Look, accounts: readonly CloudflareAccount[], draft: ChooseDraft): Step<ChooseDraft> {
  const label = 'Account';
  if (accounts.length === 1) return { label, value: accounts[0].name };
  const question = createChoiceQuestion(look, {
    label,
    title: 'Choose a Cloudflare account',
    help: ['You belong to more than one account. Choose the one that holds your domain.'],
    choices: accounts.map((account) => ({ value: account, label: account.name })),
    chosen: draft.account,
  });
  // Another account has other domains.
  return createStep(question, draft.account, (account) => (account === draft.account ? draft : { account }));
}

/** Makes the step for the domain. It has no question in an account without one. */
function createDomainStep(look: Look, draft: ChooseDraft): Step<ChooseDraft> {
  const label = 'Domain';
  const { account, domains = [], domain } = draft;
  if (!account || domains.length === 0) return { label };
  const question = createChoiceQuestion(look, {
    label,
    help: [`These domains are active in ${account.name}.`],
    choices: domains.map((name) => ({ value: name, label: name })),
    chosen: domain,
  });
  return createStep(question, domain, (answer) => (answer === domain ? draft : { account, domains, domain: answer }));
}

/** Makes the step for the address. The field starts at the domain itself, or at the address that was just refused. */
function createAddressStep(look: Look, draft: ChooseDraft): Step<ChooseDraft> {
  const label = 'Address';
  const { domain, address, taken } = draft;
  if (domain === undefined) return { label };
  const question = createTextQuestion(look, {
    label,
    help: [`The site's address. Use the domain itself or a name under it, such as www.${domain}.`],
    value: taken ?? domain,
    refusal: taken && `${taken} already has a DNS record. Setup doesn't replace a record it didn't make. Choose another address, or delete the record in Cloudflare.`,
    refuse: (answer) => (isUnder(answer.toLowerCase(), domain) ? undefined : `Enter ${domain} or a name under it, such as www.${domain}.`),
  });
  return createStep(question, address, (answer) => ({ ...draft, address: answer.toLowerCase() }));
}

/** Tells whether an address is the domain or a name under it. */
function isUnder(address: string, domain: string): boolean {
  return address === domain || (address.endsWith(`.${domain}`) && NAMES.test(address.slice(0, -domain.length)));
}
