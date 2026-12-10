// cairn-cms: the site record, `cairn-site.json`, its type, and the one check of it against
// `schema/cairn-site-1.schema.json`. Ajv compiles the schema into code it runs through
// `new Function`, which a Worker refuses, so only the Vite plugin imports this module and it
// never reaches a Worker bundle. The schema is read from the installed package, found by walking
// up from this file, since the module sits one folder deeper in `src/lib` than in `dist`.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Ajv2020, type ValidateFunction } from 'ajv/dist/2020.js';

/** The record's file name, at the site's root. */
export const SITE_RECORD_FILE = 'cairn-site.json';

/** The schema's path inside the package. */
const SCHEMA_PATH = 'schema/cairn-site-1.schema.json';

/**
 * A site record as `schema/cairn-site-1.schema.json` describes it. Every value is public: a page
 * that imports a key carries it to the browser.
 */
export interface SiteRecord {
  /** The kind of site, from the closed list in `definitions/kinds.json`. */
  kind: string;
  /** The features the site turns on. */
  features: string[];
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

/** The parsed schema and its compiled validator, made on first use. */
let compiled: { schema: { properties: Record<string, unknown> }; validate: ValidateFunction } | undefined;

/** Find the package's schema file by walking up from this module. */
function findSchema(): string {
  let dir = dirname(fileURLToPath(import.meta.url));
  for (;;) {
    const candidate = join(dir, SCHEMA_PATH);
    if (existsSync(candidate)) return candidate;
    const parent = dirname(dir);
    if (parent === dir) return join(dirname(fileURLToPath(import.meta.url)), SCHEMA_PATH);
    dir = parent;
  }
}

/** The schema and its validator, compiled once per process. */
function loadSchema(): NonNullable<typeof compiled> {
  if (compiled === undefined) {
    const schema = JSON.parse(readFileSync(findSchema(), 'utf8')) as { properties: Record<string, unknown> };
    compiled = { schema, validate: new Ajv2020({ allErrors: false, strict: false }).compile(schema) };
  }
  return compiled;
}

/** The record's top-level keys, in the schema's order, whether or not a record sets them. */
export function readSiteRecordKeys(): string[] {
  return Object.keys(loadSchema().schema.properties);
}

/**
 * Check a record's text against the schema.
 * @param text - the contents of `cairn-site.json`
 * @returns one line naming the first problem, or `undefined` when the record is valid
 */
export function validateSiteRecord(text: string): string | undefined {
  let record: unknown;
  try {
    record = JSON.parse(text);
  } catch (err) {
    return `${SITE_RECORD_FILE}: not valid JSON (${err instanceof Error ? err.message : String(err)})`;
  }
  const { validate } = loadSchema();
  if (validate(record)) return undefined;
  const first = validate.errors?.[0];
  if (first === undefined) return `${SITE_RECORD_FILE}: does not match its rules`;
  // Ajv reports a missing or unknown key at its parent, so the key joins the path here.
  const key =
    first.keyword === 'required'
      ? (first.params as { missingProperty: string }).missingProperty
      : first.keyword === 'additionalProperties'
        ? (first.params as { additionalProperty: string }).additionalProperty
        : '';
  const field = [...first.instancePath.split('/').filter(Boolean), ...(key === '' ? [] : [key])].join('.');
  return `${SITE_RECORD_FILE}: ${field === '' ? '(root)' : field} ${first.message ?? 'is invalid'}`;
}
