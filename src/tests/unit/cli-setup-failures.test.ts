// cairn-cms: how a failed run of setup reads, and what a run lists as left in place. Each case gives the
// functions a run file as plain data, so nothing here touches a disk or a provider.
import { describe, expect, it } from 'vitest';
import { failureFor } from '../../lib/cli/setup/failures.js';
import { leftInPlace } from '../../lib/cli/setup/left.js';
import type { RunFile } from '../../lib/cli/setup/run-file.js';
import { allConditions, condition } from '../../lib/diagnostics/conditions.js';
import { CairnError } from '../../lib/diagnostics/error.js';

const ANSWERS = {
  siteName: 'Harbor',
  kind: 'personal',
  theme: 'waymark',
  themeOptions: {},
  aiPosture: 'decline',
  address: 'harbor.example.com',
  email: 'ada@example.com',
} as const;
const FULL: RunFile = {
  answers: ANSWERS,
  cloudflare: { accountId: 'a1', zoneId: 'z1', zoneName: 'example.com', databaseId: 'd1', deployed: true },
  github: { appId: 1, appSlug: 'cairn-harbor', ownerLogin: 'ada', installationId: 3, repositoryId: 4, repositoryName: 'harbor' },
  deployToken: { id: 't1', stored: true },
};
const NOWHERE = { keyFileExists: false, signedIn: false };
const NOTHING = { run: {}, ...NOWHERE };

const KEPT = 'Setup stopped at this step and kept what it had finished.';
const CREATED_NOTHING = 'Setup stopped before it created anything.';
const KEY_FILE = "The app's key is in .cairn/app-key.json. Setup needs it to continue. To abandon this site, delete the file and the app.";
const SIGN_IN = 'This computer is still signed in to Cloudflare. To sign out, run `npx cf auth delete cairn-setup`.';

const SETUP_IDS = allConditions()
  .map(({ id }) => id)
  .filter((id) => id.startsWith('setup.'));

describe('a failure', () => {
  it('every setup condition has a did sentence', () => {
    const said = Object.fromEntries(SETUP_IDS.map((id) => [id, failureFor(new CairnError(id), NOTHING).did]));
    expect(said).toEqual({
      'setup.folder-not-empty': CREATED_NOTHING,
      'setup.state-unreadable': 'Setup left the file untouched.',
      'setup.inputs-invalid': CREATED_NOTHING,
      'setup.step-failed': CREATED_NOTHING,
      'setup.no-terminal': CREATED_NOTHING,
      'setup.over-ssh': CREATED_NOTHING,
      'setup.no-keyring': CREATED_NOTHING,
      'setup.sign-in-failed': CREATED_NOTHING,
      'setup.token-rejected': CREATED_NOTHING,
      'setup.token-role-missing': CREATED_NOTHING,
      'setup.no-domain': CREATED_NOTHING,
      'setup.address-in-use': CREATED_NOTHING,
      'setup.name-taken': CREATED_NOTHING,
      'setup.provider-unreachable': KEPT,
      'setup.provider-refused': KEPT,
      'setup.approval-timed-out': 'Setup closed the local page and kept what it had finished.',
      'setup.install-refused': "Setup removed each install it couldn't use.",
      'setup.app-key-lost': "Setup forgot the app, since it can't sign in as it.",
      'setup.key-file-refused': 'Setup left the file untouched.',
      'setup.https-timeout': 'Setup deployed the site and stopped waiting.',
    });
  });

  it('a run that left something in place never says it created nothing', () => {
    const leftovers = {
      'a database': { ...NOTHING, run: { cloudflare: { databaseId: 'd1' } } },
      'a deploy': { ...NOTHING, run: { cloudflare: { deployed: true } } },
      'an app': { ...NOTHING, run: { github: { appSlug: 'cairn-harbor' } } },
      'a deploy token': { ...NOTHING, run: { deployToken: { id: 't1', stored: false } } },
      'an app it no longer uses': { ...NOTHING, run: { leftBehind: [{ kind: 'GitHub App', name: 'cairn-old', link: 'https://example.com' }] } },
      'the key file': { ...NOTHING, keyFileExists: true },
      'the sign-in': { ...NOTHING, signedIn: true },
    };
    for (const [thing, facts] of Object.entries(leftovers)) {
      for (const id of SETUP_IDS) {
        const { did, left } = failureFor(new CairnError(id), facts);
        expect(did, `${thing}, ${id}`).not.toBe(CREATED_NOTHING);
        expect(left, `${thing}, ${id}`).toBeTruthy();
      }
      expect(failureFor(new CairnError('setup.token-role-missing'), facts).did, thing).toBe(KEPT);
    }
  });

  it('a failure is the title, what setup did, what is left, and the remediation', () => {
    const { title, remediation } = condition('setup.https-timeout');
    const facts = { run: { github: { appSlug: 'cairn-harbor' } }, keyFileExists: false, signedIn: true };
    expect(failureFor(new CairnError('setup.https-timeout', { message: 'No answer in 10 minutes' }), facts)).toEqual({
      happened: title,
      did: 'Setup deployed the site and stopped waiting.',
      left: 'GitHub App cairn-harbor. To remove it, go to github.com/settings/apps/cairn-harbor. This computer is still signed in to Cloudflare. To sign out, run npx cf auth delete cairn-setup.',
      do: remediation,
      detail: 'No answer in 10 minutes',
    });
    // A run that left nothing has no third part, and an error that adds nothing to the title has no detail.
    expect(failureFor(new CairnError('setup.https-timeout'), NOTHING)).toEqual({
      happened: title,
      did: 'Setup deployed the site and stopped waiting.',
      do: remediation,
    });
  });

  it('an error that is no setup condition still gets four parts', () => {
    const { title, remediation } = condition('setup.step-failed');
    const other = allConditions().find(({ id }) => !id.startsWith('setup.'))!;
    const cases: [unknown, string][] = [
      [new Error('disk full'), 'disk full'],
      ['a thrown string', 'a thrown string'],
      [new CairnError(other.id, { message: 'something else broke' }), 'something else broke'],
    ];
    for (const [error, detail] of cases) {
      expect(failureFor(error, { ...NOTHING, signedIn: true })).toEqual({
        happened: title,
        did: KEPT,
        left: SIGN_IN.replaceAll('`', ''),
        do: remediation,
        detail,
      });
    }
  });
});

describe('what a run left in place', () => {
  it('lists the database, bucket, email, Worker, app, install, and deploy token the run file names, each with how to remove it', () => {
    const DATABASE =
      '**Database** harbor-auth. It stores the list of people who can sign in. To remove it, go to D1 SQL database in the Cloudflare account.';
    const APP =
      '**GitHub App** cairn-harbor, installed on ada/harbor. The site saves your edits through it. To remove it, go to github.com/settings/apps/cairn-harbor.';
    const MAYBE_WORKER =
      '**Worker** harbor. Setup might have stopped before creating it. To remove it, go to Workers & Pages in the Cloudflare account.';
    expect(leftInPlace(FULL, NOWHERE)).toEqual([
      DATABASE,
      "**Storage bucket** harbor-media. It stores the site's media files. To remove it, go to R2 object storage in the Cloudflare account, empty the bucket, and then delete it.",
      '**Email sending** for harbor.example.com. The site sends its sign-in links through it. To remove it, open harbor.example.com under Email Sending in the Cloudflare account and select Remove Domain in its settings. Then delete its _dmarc record from the domain\'s DNS records.',
      '**Worker** harbor. It serves harbor.example.com. To remove it, go to Workers & Pages in the Cloudflare account.',
      APP,
      '**Deploy token** cairn-deploy-harbor. It is stored in GitHub as the secret CLOUDFLARE_API_TOKEN. It can change every Worker and database in this Cloudflare account. To revoke it, delete it under API tokens in the Cloudflare account.',
    ]);

    // Right after the database, the run file can't say whether the bucket and email exist.
    const early = leftInPlace({ answers: ANSWERS, cloudflare: { databaseId: 'd1' } }, NOWHERE);
    expect(early).toEqual([
      DATABASE,
      expect.stringContaining('**Storage bucket** harbor-media. Setup might have stopped before creating it.'),
      expect.stringContaining('**Email sending** for harbor.example.com. Setup might have stopped before turning it on.'),
    ]);

    // An app proves both, and so does one the run no longer uses, whose install a failed deploy can have followed.
    const old = { kind: 'GitHub App', name: 'cairn-old', link: 'https://github.com/settings/apps/cairn-old/advanced' };
    const forgotten = leftInPlace({ answers: ANSWERS, cloudflare: { databaseId: 'd1' }, leftBehind: [old] }, NOWHERE);
    expect(forgotten.filter((line) => line.includes('might have stopped'))).toEqual([MAYBE_WORKER]);

    // Once the app is installed, a deploy that failed can have left a Worker.
    const undeployed = leftInPlace({ ...FULL, cloudflare: { databaseId: 'd1' } }, NOWHERE);
    expect(undeployed).toContain(MAYBE_WORKER);
    expect(early.join(' ')).not.toContain('Worker');

    // Before the install, no line claims one, and no line claims GitHub holds a token it doesn't.
    expect(leftInPlace({ github: { appSlug: 'cairn-harbor' } }, NOWHERE)).toEqual([
      '**GitHub App** cairn-harbor. To remove it, go to github.com/settings/apps/cairn-harbor.',
    ]);
    expect(leftInPlace({ answers: ANSWERS, deployToken: { id: 't1', stored: false } }, NOWHERE)).toEqual([
      "**Deploy token** cairn-deploy-harbor. It isn't stored in GitHub yet. It can change every Worker and database in this Cloudflare account. To revoke it, delete it under API tokens in the Cloudflare account.",
    ]);

    // A stop or a lost answer while Cloudflare creates one leaves no id.
    expect(leftInPlace({ answers: ANSWERS, cloudflare: { databaseStarted: true }, deployToken: { stored: false } }, NOWHERE)).toEqual([
      expect.stringContaining('**Database** harbor-auth. Setup might have stopped before creating it.'),
      expect.stringContaining('**Deploy token** cairn-deploy-harbor. Setup might have stopped before creating it. It can change every Worker'),
    ]);

    // A file that has lost its site name still lists the database, by its id.
    expect(leftInPlace({ cloudflare: { databaseId: 'd1' } }, NOWHERE)[0]).toContain('**Database** d1.');

    expect(forgotten.at(-1)).toBe(`**GitHub App** cairn-old is no longer used. Remove it at ${old.link}.`);
  });

  it('names the key file while it exists and the sign-in while it lasts', () => {
    expect(leftInPlace({}, { keyFileExists: true, signedIn: false })).toEqual([KEY_FILE]);
    expect(leftInPlace({}, { keyFileExists: false, signedIn: true })).toEqual([SIGN_IN]);
    expect(leftInPlace(FULL, { keyFileExists: true, signedIn: true }).slice(-2)).toEqual([KEY_FILE, SIGN_IN]);
  });

  it('lists nothing for a run that created nothing', () => {
    expect(leftInPlace({}, NOWHERE)).toEqual([]);
    // Answers and the chosen account are choices, and nothing was made from them yet.
    const chosen = { answers: { ...ANSWERS, siteName: '!' }, cloudflare: { accountId: 'a1', zoneId: 'z1' } };
    expect(leftInPlace(chosen, NOWHERE)).toEqual([]);
  });
});
