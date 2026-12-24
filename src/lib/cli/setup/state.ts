// cairn-cms: setup's state file, `.cairn/setup.json`. It holds the inputs a run was started with and
// nothing else, so a later run needs none of them again. What a run finished is never recorded here:
// each step reads that from the folder. The schema is closed at every level, so no other value, such as
// a token, can reach the file by way of the inputs.
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { Ajv2020, type ValidateFunction } from 'ajv/dist/2020.js';
import { CairnError } from '../../diagnostics/error.js';
import { resolveSourceRoot } from '../../guidance/install.js';
import type { CloudflareResources } from '../../scaffold/cloudflare.js';
import { WORK_DIR, type SiteFilesInput } from './write-files.js';

/** The state file's path from the site's root. */
const STATE_PATH = `${WORK_DIR}/setup.json`;

/** What setup makes a site from. */
export interface SetupInputs extends SiteFilesInput {
  /** Who the site's first commit is by. */
  readonly author: { readonly name: string; readonly email: string };
  /** The Cloudflare resources the site's config names, given once they exist. */
  readonly resources: CloudflareResources;
}

const TEXT = { type: 'string', minLength: 1 };

/** An object that holds these keys and no other, with all but the optional ones required. */
function closed(properties: Record<string, object>, optional: readonly string[] = []): object {
  const required = Object.keys(properties).filter((key) => !optional.includes(key));
  return { type: 'object', additionalProperties: false, properties, required };
}

/** Compiles the state's schema, which takes the record's from the installed package. */
async function compileSchema(): Promise<ValidateFunction> {
  const record = JSON.parse(await readFile(resolveSourceRoot('schema/cairn-site-1.schema.json'), 'utf8')) as { $id: string };
  const inputs = {
    record: { $ref: record.$id },
    siteName: TEXT,
    author: closed({ name: TEXT, email: TEXT }),
    resources: closed(
      { workerName: TEXT, authDatabase: closed({ name: TEXT, id: TEXT }), mediaBucket: TEXT, accountId: TEXT },
      ['accountId'],
    ),
  };
  // The record's schema fills the default theme, so a record without one equals its saved form.
  const ajv = new Ajv2020({ strict: false, useDefaults: true });
  return ajv.addSchema(record).compile(closed(inputs, Object.keys(inputs)));
}

/** Names the first place a value breaks the schema, and never the value there. */
function describeProblem(validate: ValidateFunction): string {
  const first = validate.errors?.[0];
  const where = first?.instancePath ? first.instancePath : 'the top level';
  // Ajv reports an unknown key at its parent, so the key is named here.
  const { additionalProperty } = (first?.params ?? {}) as { additionalProperty?: string };
  const key = additionalProperty === undefined ? '' : ` (${additionalProperty})`;
  return `${where}: ${first?.message ?? 'invalid'}${key}`;
}

/** Reads the saved inputs, or none when no run saved any. */
async function readInputs(root: string, validate: ValidateFunction): Promise<Partial<SetupInputs>> {
  let text: string;
  try {
    text = await readFile(join(root, STATE_PATH), 'utf8');
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return {};
    throw new CairnError('setup.state-unreadable', { cause: err, message: `${STATE_PATH} can't be read` });
  }
  let state: unknown;
  try {
    state = JSON.parse(text);
  } catch (err) {
    throw new CairnError('setup.state-unreadable', { cause: err, message: `${STATE_PATH} isn't valid JSON` });
  }
  if (!validate(state)) {
    throw new CairnError('setup.state-unreadable', {
      message: `${STATE_PATH} doesn't match its schema at ${describeProblem(validate)}`,
    });
  }
  return state as Partial<SetupInputs>;
}

/**
 * Joins the inputs a run was given to the saved ones, and saves what they add.
 * @param root - the site's folder, which may be absent
 * @param given - this run's inputs, without any the caller leaves to the saved ones
 * @returns every input known so far
 * @throws CairnError `setup.state-unreadable` when the saved inputs can't be read, and
 *  `setup.inputs-invalid` when a given one breaks the schema or differs from the saved one. Neither
 *  saves anything
 */
export async function saveInputs(root: string, given: Partial<SetupInputs>): Promise<Partial<SetupInputs>> {
  const validate = await compileSchema();
  // The copy is what the file would hold: an input set to `undefined` is one left out.
  const added = JSON.parse(JSON.stringify(given)) as Partial<SetupInputs>;
  if (!validate(added)) {
    throw new CairnError('setup.inputs-invalid', { message: `Setup can't use its inputs at ${describeProblem(validate)}` });
  }
  const saved = await readInputs(root, validate);
  for (const key of Object.keys(added) as (keyof SetupInputs)[]) {
    if (saved[key] !== undefined && !isDeepStrictEqual(saved[key], added[key])) {
      throw new CairnError('setup.inputs-invalid', { message: `${key} differs from the value saved in ${STATE_PATH}` });
    }
  }
  const inputs = { ...saved, ...added };
  if (isDeepStrictEqual(inputs, saved)) return saved;
  await mkdir(join(root, WORK_DIR), { recursive: true });
  const unfinished = join(root, `${STATE_PATH}.tmp`);
  await writeFile(unfinished, `${JSON.stringify(inputs, null, 2)}\n`);
  await rename(unfinished, join(root, STATE_PATH));
  return inputs;
}
