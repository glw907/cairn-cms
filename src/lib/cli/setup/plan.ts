// cairn-cms: a plan of a setup run, which an agent shows to the owner before anything is made. It takes its names, its
// steps, and its settings from the code that a run and its screens use, so it says what a run does.
import { API_TOKENS_SWITCH, listReviewRows, type ReviewRow } from '../term/index.js';
import type { KindChoice } from './choices.js';
import { deriveNames } from './names.js';
import type { SetupAnswers } from './run-file.js';
import { STEP_ROWS } from './step-rows.js';

/** The Cloudflare account and domain a site goes on. */
interface PlanCloudflare {
  readonly accountId: string;
  readonly accountName: string;
  readonly zoneId: string;
  readonly zoneName: string;
}

/** What setup is about to do. `schema/cairn-setup-plan.schema.json` holds its shape. */
export interface SetupPlan {
  readonly schemaVersion: 1;
  /** The engine version that made it. */
  readonly engine: string;
  readonly madeAt: string;
  readonly folder: string;
  /** Whether Cloudflare confirmed the domain, the address, and the names. */
  readonly checked: boolean;
  readonly cloudflare?: PlanCloudflare;
  readonly answers: SetupAnswers;
  readonly creates: Omit<ReturnType<typeof deriveNames>, 'slug'>;
  readonly steps: readonly { readonly id: string; readonly label: string }[];
  readonly approvals: readonly { readonly waiting: string; readonly sentence: string }[];
  readonly review: readonly ReviewRow[];
}

/** What {@link makePlan} makes a plan from. */
export interface PlanInput {
  readonly answers: SetupAnswers;
  /** The kinds of site the answers were chosen from. */
  readonly kinds: readonly KindChoice[];
  readonly engine: string;
  /** The site's folder, as an absolute path. */
  readonly folder: string;
  /** Whether the environment holds a Cloudflare token, so that nobody signs in to Cloudflare. */
  readonly hasToken: boolean;
  /** The account and domain, once Cloudflare has confirmed them. The plan is unchecked without them. */
  readonly cloudflare?: PlanCloudflare;
}

/** Makes a plan. It reaches nothing and writes nothing. */
export function makePlan({ answers, kinds, engine, folder, hasToken, cloudflare }: PlanInput): SetupPlan {
  const { slug: _, ...creates } = deriveNames(answers.siteName);
  const { repository, app } = creates;
  const { siteName: name, address, email } = answers;
  const signIn = {
    waiting: 'approve-cloudflare',
    sentence: `Sign in to Cloudflare in the page that opens, check the code, turn on ${API_TOKENS_SWITCH}, and approve.`,
  };
  return {
    schemaVersion: 1,
    engine,
    madeAt: new Date().toISOString(),
    folder,
    checked: cloudflare !== undefined,
    ...(cloudflare && { cloudflare }),
    answers,
    creates,
    steps: STEP_ROWS.map(({ id, label }) => ({ id, label })),
    approvals: [
      ...(hasToken ? [] : [signIn]),
      { waiting: 'approve-create-repository', sentence: `On the page that opens, make the empty repository ${repository}.` },
      { waiting: 'approve-create-app', sentence: `On the same page, create the GitHub app ${app}.` },
      { waiting: 'approve-install-repo', sentence: `Install the app on ${repository} only.` },
    ],
    review: listReviewRows({
      kinds,
      answers: { ...answers, name },
      accounts: { ...creates, domain: cloudflare?.zoneName, address, email, folder },
    }),
  };
}
