// cairn-cms: reads the plan that `cairn new --apply` runs. The owner approved what the plan shows, so a plan is
// refused when setup in this folder wouldn't have made it. Nothing here reaches a provider.
import { existsSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { Ajv2020 } from 'ajv/dist/2020.js';
import { CairnError } from '../../diagnostics/error.js';
import { isOnDomain } from './address.js';
import { readAnswers } from './answers.js';
import { readPackageJson, type KindChoice } from './choices.js';
import { isCloudflareId } from './cloudflare/session.js';
import { makePlan, type SetupPlan } from './plan.js';
import { readStateFile } from './state.js';

/** A plan that Cloudflare confirmed when it was made. */
export type CheckedPlan = SetupPlan & Required<Pick<SetupPlan, 'cloudflare'>>;

/** What a plan is read against. */
export interface PlanFileOptions {
  /** The site's folder, as an absolute path. */
  readonly root: string;
  /** The plan's path, from the site's folder or absolute. */
  readonly planPath: string;
  /** The kinds of site this engine offers. */
  readonly kinds: readonly KindChoice[];
  /** This engine's version. */
  readonly engine: string;
  /** Whether a run has started in the folder. `--plan` makes no plan there. */
  readonly isStarted: boolean;
}

/** Reads the plan's own answers as flags, so that they pass every check a typed answer does. */
function isAnswerable({ answers, cloudflare: { accountId } }: CheckedPlan, kinds: readonly KindChoice[]): boolean {
  const { siteName, kind, theme, themeOptions, aiPosture, address, email } = answers;
  const one = { name: [siteName], kind: [kind], theme: [theme], address: [address], email: [email], ai: [aiPosture], account: [accountId] };
  const chosen = Object.entries(themeOptions).map(([key, value]) => `${key}=${value}`);
  return isDeepStrictEqual(readAnswers({ ...one, 'theme-option': chosen }, kinds), { answers, accountId });
}

/** Tells whether a plan is the one its answers make, so that no part of what the owner read is out of step with them. */
function isUnedited(plan: CheckedPlan, { kinds, engine, root }: PlanFileOptions): boolean {
  const { answers, cloudflare } = plan;
  if (!isAnswerable(plan, kinds) || !isCloudflareId(cloudflare.zoneId) || !isOnDomain(answers.address, cloudflare.zoneName)) return false;
  // The token may be set for only one of the two commands, so either list of approvals is right.
  const hasToken = !plan.approvals.some(({ waiting }) => waiting === 'approve-cloudflare');
  const remade = { ...makePlan({ answers, kinds, engine, folder: root, hasToken, cloudflare }), madeAt: plan.madeAt };
  return isDeepStrictEqual(JSON.parse(JSON.stringify(remade)), plan);
}

/**
 * Reads a plan file, and says why setup can't run it when it can't.
 * @returns the plan, or a refusal that names the way to make another
 */
export async function readPlanFile(options: PlanFileOptions): Promise<{ plan: CheckedPlan } | { refusal: string }> {
  const { root, planPath, engine, isStarted } = options;
  const goOn = 'Setup has already started in this folder. To continue that run, use `npx cairn new` in a terminal.';
  const again = isStarted ? goOn : 'Make the plan again with `npx cairn new --plan` and its answers.';
  const path = resolve(root, planPath);
  if (!existsSync(path)) return { refusal: `There is no plan file at ${planPath}. ${isStarted ? goOn : 'Make one with `npx cairn new --plan` and its answers.'}` };
  const schema = await readPackageJson<object>('schema/cairn-setup-plan.schema.json');
  let plan: SetupPlan;
  try {
    plan = (await readStateFile<SetupPlan>(dirname(path), basename(path), new Ajv2020({ strict: false }).compile(schema))) as SetupPlan;
  } catch (err) {
    if (!(err instanceof CairnError)) throw err;
    return { refusal: `${err.detail}. ${again}` };
  }
  const { cloudflare } = plan;
  if (cloudflare === undefined) return { refusal: `Cloudflare hasn't checked this plan. ${again}` };
  if (plan.folder !== root) return { refusal: `This plan is for another folder, ${plan.folder}. ${isStarted ? goOn : 'Run it there, or make a plan for this folder with `npx cairn new --plan`.'}` };
  if (plan.engine !== engine) return { refusal: `Version ${plan.engine} of cairn made this plan, and this is version ${engine}. ${again}` };
  const read: CheckedPlan = { ...plan, cloudflare };
  if (!isUnedited(read, options)) return { refusal: `This plan was changed after setup made it. ${again}` };
  return { plan: read };
}
