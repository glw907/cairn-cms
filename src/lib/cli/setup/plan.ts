// cairn-cms: a plan of a setup run, which an agent shows to the owner before anything is made. It takes its names, its
// steps, and its settings from the code that a run and its screens use, so it says what a run does.
import { readFile } from 'node:fs/promises';
import { Ajv2020 } from 'ajv/dist/2020.js';
import { resolveSourceRoot } from '../../guidance/install.js';
import { listReviewRows, type ReviewRow } from '../term/index.js';
import type { SetupAnswers } from './answers.js';
import type { KindChoice } from './choices.js';
import { deriveNames } from './names.js';
import { readStateFile } from './state.js';
import { STEP_ROWS } from './step-rows.js';
import { WORK_DIR } from './write-files.js';

/** Where a checked plan is saved, from the site's folder. */
export const PLAN_PATH = `${WORK_DIR}/plan.json`;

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
  /** The account and domain, once Cloudflare has confirmed them. The plan is unchecked without them. */
  readonly cloudflare?: PlanCloudflare;
}

/** Makes a plan. It reaches nothing and writes nothing. */
export function makePlan({ answers, kinds, engine, folder, cloudflare }: PlanInput): SetupPlan {
  const { slug: _, ...creates } = deriveNames(answers.siteName);
  const { siteName: name, address, email } = answers;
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
      {
        waiting: 'approve-cloudflare',
        sentence: 'Sign in to Cloudflare in the page that opens, check the code, turn on the API tokens switch, and approve.',
      },
      { waiting: 'approve-create-repository', sentence: `On the page that opens, make the empty repository ${creates.repository}.` },
      { waiting: 'approve-create-app', sentence: `On the same page, create the GitHub app ${creates.app}.` },
      { waiting: 'approve-install-repo', sentence: `Install the app on ${creates.repository} only.` },
    ],
    review: listReviewRows({
      kinds,
      answers: { ...answers, name },
      accounts: { ...creates, domain: cloudflare?.zoneName, address, email, folder },
    }),
  };
}

/**
 * Reads a plan file, or gives nothing when there is none.
 * @throws CairnError `setup.state-unreadable` when the file can't be read or isn't a plan
 */
export async function readPlan(root: string): Promise<SetupPlan | undefined> {
  const schema = JSON.parse(await readFile(resolveSourceRoot('schema/cairn-setup-plan.schema.json'), 'utf8')) as object;
  const plan = await readStateFile<SetupPlan>(root, PLAN_PATH, new Ajv2020({ strict: false }).compile(schema));
  return 'schemaVersion' in plan ? (plan as SetupPlan) : undefined;
}
