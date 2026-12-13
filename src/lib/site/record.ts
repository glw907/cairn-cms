// cairn-cms: the site record, `cairn-site.json`, its type, and the one check of it against
// `schema/cairn-site-1.schema.json`. Ajv compiles the schema into code it runs through
// `new Function`, which a Worker refuses, so only the Vite plugin imports this module and it
// never reaches a Worker bundle. The schema is read from the installed package through the
// package's self-reference, the way `readEnginePeers` finds the dependency floors.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { Ajv2020, type ValidateFunction } from 'ajv/dist/2020.js';

/** The record's file name, at the site's root. */
export const SITE_RECORD_FILE = 'cairn-site.json';

/**
 * A site record as `schema/cairn-site-1.schema.json` describes it. Every value is public: a page
 * that imports a key carries it to the browser.
 */
export interface SiteRecord {
  /** The kind of site, from the closed list in `definitions/kinds.json`. */
  kind: string;
  /** The features the site turns on. */
  features: string[];
  /**
   * The id of the site's public theme, a folder under the installed package's `src/lib/themes`.
   * The schema's default fills `waymark` when the file leaves the key out.
   */
  theme: string;
  /** The theme's option choices, keyed by the option keys in the theme's manifest. */
  themeOptions: Record<string, string | number | boolean>;
  /** Whether the site invites or declines AI use of its content; absent until the owner chooses. */
  aiPosture?: 'invite' | 'decline';
  /** What wrote the site. */
  scaffold: { engine: string; composer?: string };
  /** The values the setup tool writes once when it deploys the site. */
  deploy: {
    publicOrigin: string;
    emailFrom: string;
    github: { owner: string; repo: string; branch: string; appId: string; installationId: string };
  };
}

/** The schema's top-level keys, its compiled validator, and the installed package's root. */
interface LoadedSchema {
  keys: string[];
  validate: ValidateFunction;
  root: string;
}

let loaded: LoadedSchema | undefined;

/** The schema's keys and validator, compiled once per process. */
function loadSchema(): LoadedSchema {
  if (loaded === undefined) {
    const root = dirname(createRequire(import.meta.url).resolve('@glw907/cairn-cms/package.json'));
    const schema = JSON.parse(readFileSync(join(root, 'schema/cairn-site-1.schema.json'), 'utf8')) as {
      properties: Record<string, unknown>;
    };
    // useDefaults writes each schema default into the parsed record, so a record with no theme key
    // reads as the default theme for every reader.
    const ajv = new Ajv2020({ strict: false, useDefaults: true });
    loaded = { keys: Object.keys(schema.properties), validate: ajv.compile(schema), root };
  }
  return loaded;
}

/** The record's top-level keys, in the schema's order, whether or not a record sets them. */
export function readSiteRecordKeys(): string[] {
  return loadSchema().keys;
}

/**
 * Read the site's `cairn-site.json` and check it.
 * @param root - the site's root folder
 * @returns `undefined` when the site has no record, the record when it is valid, or one line
 *  naming its first problem
 */
export function readSiteRecord(root: string): { record: SiteRecord } | { problem: string } | undefined {
  const file = join(root, SITE_RECORD_FILE);
  return existsSync(file) ? validateSiteRecord(readFileSync(file, 'utf8')) : undefined;
}

/** Parse and validate a record's text against the schema, naming the first problem as one line. */
function validateSiteRecord(text: string): { record: SiteRecord } | { problem: string } {
  let record: unknown;
  try {
    record = JSON.parse(text);
  } catch (err) {
    return { problem: `${SITE_RECORD_FILE}: not valid JSON (${err instanceof Error ? err.message : String(err)})` };
  }
  const { validate } = loadSchema();
  if (validate(record)) return themeProblem(record as SiteRecord) ?? { record: record as SiteRecord };
  const first = validate.errors?.[0];
  if (first === undefined) return { problem: `${SITE_RECORD_FILE}: does not match its rules` };
  // Ajv reports a missing or unknown key at its parent, so the key joins the path here.
  const params = first.params as { missingProperty?: string; additionalProperty?: string };
  const key = params.missingProperty ?? params.additionalProperty;
  const field = [...first.instancePath.split('/').filter(Boolean), ...(key === undefined ? [] : [key])].join('.');
  return { problem: `${SITE_RECORD_FILE}: ${field === '' ? '(root)' : field} ${first.message ?? 'is invalid'}` };
}

/**
 * One line when the record names a theme the installed package doesn't hold, or `undefined`. The
 * schema has already held the id to a lowercase name, so it can't climb out of the themes folder.
 */
function themeProblem(record: SiteRecord): { problem: string } | undefined {
  const themes = join(loadSchema().root, 'src/lib/themes');
  if (statSync(join(themes, record.theme), { throwIfNoEntry: false })?.isDirectory()) return undefined;
  const entries = readdirSync(themes, { withFileTypes: true });
  const held = entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort().join(', ');
  return { problem: `${SITE_RECORD_FILE}: theme "${record.theme}" is not a theme this package holds (it holds ${held})` };
}
