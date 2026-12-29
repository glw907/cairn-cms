// cairn-cms: setup's state file, `.cairn/setup.json`. It holds the inputs a run was started with and
// nothing else, so a later run needs none of them again. What a run finished is never recorded here:
// each step reads that from the folder. The schema is closed at every level, so no other value, such as
// a token, can reach the file by way of the inputs.
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { Ajv2020, type ValidateFunction } from 'ajv/dist/2020.js';
import { CairnError } from '../../diagnostics/error.js';
import { readIfExists, resolveSourceRoot } from '../../guidance/install.js';
import { checkedDatabaseId, type CloudflareResources } from '../../scaffold/cloudflare.js';
import { placeFile, WORK_DIR, type SiteFilesInput } from './write-files.js';

/** The state file's path from the site's root. */
const STATE_PATH = `${WORK_DIR}/setup.json`;

/** What setup makes a site from. */
export interface SetupInputs extends SiteFilesInput {
  /** Who the site's first commit is by. */
  readonly author: { readonly name: string; readonly email: string };
  /** The Cloudflare resources the site's config names, given once they exist. */
  readonly resources: CloudflareResources;
}

/** A string that isn't empty, as a schema. */
export const TEXT = { type: 'string', minLength: 1 };

/** Whether `siteFiles` takes this database id. */
export function isDatabaseId(id: string): boolean {
  try {
    checkedDatabaseId(id);
    return true;
  } catch {
    return false;
  }
}

/** An object that holds these keys and no other, with all but the optional ones required. */
export function closed(properties: Record<string, object>, optional: readonly string[] = []): object {
  const required = Object.keys(properties).filter((key) => !optional.includes(key));
  return { type: 'object', additionalProperties: false, properties, required };
}

/** Compiles the state's schema, which takes the record's from the installed package. */
async function compileSchema(): Promise<ValidateFunction> {
  const record = JSON.parse(await readFile(resolveSourceRoot('schema/cairn-site-1.schema.json'), 'utf8')) as { $id: string };
  const entries = await readdir(resolveSourceRoot('src/lib/themes'), { withFileTypes: true });
  const themes = entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);
  const inputs = {
    // The record's schema takes any theme name, and a saved one that's wrong couldn't be corrected.
    record: { $ref: record.$id, properties: { theme: { enum: themes } } },
    siteName: TEXT,
    author: closed({ name: TEXT, email: TEXT }),
    resources: closed(
      // `siteFiles` throws on an id of any other form, and a saved one couldn't be corrected.
      { workerName: TEXT, authDatabase: closed({ name: TEXT, id: { type: 'string', format: 'uuid' } }), mediaBucket: TEXT, accountId: TEXT },
      ['accountId'],
    ),
  };
  // The record's schema fills the default theme, so a record without one equals its saved form.
  const ajv = new Ajv2020({ strict: false, useDefaults: true, formats: { uuid: isDatabaseId } });
  return ajv.addSchema(record).compile(closed(inputs, Object.keys(inputs)));
}

/** Names the first place a value breaks the schema and what is wrong there, and never the value. */
export function describeProblem(validate: ValidateFunction): string {
  const first = validate.errors?.[0];
  // Ajv reports an unknown or a missing key at its parent, so the key joins the path here.
  const params = (first?.params ?? {}) as { additionalProperty?: string; missingProperty?: string; allowedValues?: string[] };
  const { additionalProperty, missingProperty, allowedValues } = params;
  const keys = [...(first?.instancePath.split('/').slice(1) ?? []), additionalProperty ?? missingProperty];
  const path = keys.filter((key) => key !== undefined).join('.') || 'the whole value';
  if (additionalProperty !== undefined) return `${path} isn't expected`;
  if (missingProperty !== undefined) return `${path} is missing`;
  if (allowedValues !== undefined) return `${path} isn't one of ${allowedValues.join(', ')}`;
  return first?.keyword === 'minLength' ? `${path} is empty` : `${path} ${first?.message ?? 'is invalid'}`;
}

/**
 * Reads one of setup's JSON files, which is an empty object when no run saved it.
 * @param root - the site's folder
 * @param path - the file's path from there, which an error names
 * @param validate - the file's compiled schema
 * @throws CairnError `setup.state-unreadable` when the file can't be read or breaks its schema
 */
export async function readStateFile<T extends object>(root: string, path: string, validate: ValidateFunction): Promise<Partial<T>> {
  let text: string | null;
  try {
    text = await readIfExists(join(root, path));
  } catch (err) {
    throw new CairnError('setup.state-unreadable', {
      cause: err,
      message: `${path} can't be read (${err instanceof Error ? err.message : String(err)})`,
    });
  }
  if (text === null) return {};
  let state: unknown;
  try {
    state = JSON.parse(text);
  } catch (err) {
    throw new CairnError('setup.state-unreadable', { cause: err, message: `${path} isn't valid JSON` });
  }
  if (!validate(state)) {
    throw new CairnError('setup.state-unreadable', {
      message: `${path} doesn't match its schema: ${describeProblem(validate)}`,
    });
  }
  return state as Partial<T>;
}

/**
 * Joins the inputs a run was given to the saved ones, and saves what they add.
 * @param root - the site's folder, which may be absent
 * @param given - this run's inputs, without any the caller leaves to the saved ones
 * @param replace - whether a given input takes the place of a saved one that differs. That's safe only
 *  while the folder holds none of the site's files, which are made from the saved ones
 * @returns every input known so far
 * @throws CairnError `setup.state-unreadable` when the saved inputs can't be read, and
 *  `setup.inputs-invalid` when a given one breaks the schema, or differs from the saved one and doesn't
 *  replace it. Neither saves anything
 */
export async function saveInputs(root: string, given: Partial<SetupInputs>, replace = false): Promise<Partial<SetupInputs>> {
  const validate = await compileSchema();
  // The copy is what the file would hold: an input set to `undefined` is one left out.
  const added = JSON.parse(JSON.stringify(given)) as Partial<SetupInputs>;
  if (!validate(added)) {
    throw new CairnError('setup.inputs-invalid', { message: `Setup can't use its inputs: ${describeProblem(validate)}` });
  }
  const saved = await readStateFile<SetupInputs>(root, STATE_PATH, validate);
  for (const key of Object.keys(added) as (keyof SetupInputs)[]) {
    if (!replace && saved[key] !== undefined && !isDeepStrictEqual(saved[key], added[key])) {
      throw new CairnError('setup.inputs-invalid', { message: `${key} differs from the value saved in ${STATE_PATH}` });
    }
  }
  const inputs = { ...saved, ...added };
  if (isDeepStrictEqual(inputs, saved)) return saved;
  await placeFile(root, STATE_PATH, `${JSON.stringify(inputs, null, 2)}\n`);
  return inputs;
}
