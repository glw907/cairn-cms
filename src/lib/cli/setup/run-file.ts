// cairn-cms: setup's run file, `.cairn/run.json`. It holds what a run learns as it goes, such as the ids
// of what it created, so a stopped run can go on. This module is its one reader and writer. The file
// never holds a secret: its schema names every key but a theme's options, so a key no one planned for is
// refused before it reaches the disk.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Ajv2020 } from 'ajv/dist/2020.js';
import type { AiPosture } from '../../content/types.js';
import { CairnError } from '../../diagnostics/error.js';
import { closed, describeProblem, readStateFile, TEXT } from './state.js';
import { placeFile, WORK_DIR } from './write-files.js';

/** The run file's path from the site's root. */
export const RUN_PATH = `${WORK_DIR}/run.json`;

/** What a finished run can leave for the owner to look at. */
const ATTENTION = ['workflow-failed', 'workflow-slow', 'mail-refused', 'sign-out-failed', 'key-file-kept'] as const;

/** Something a run leaves for the owner to look at. */
export type AttentionId = (typeof ATTENTION)[number];

/** What a run has learned so far. A section, or an id inside one, is absent until the run learns it. */
export interface RunFile {
  /** What the person settled on in Review. */
  readonly answers?: {
    readonly siteName: string;
    readonly kind: string;
    readonly theme: string;
    readonly themeOptions: Readonly<Record<string, string>>;
    readonly aiPosture: AiPosture;
    /** The site's host name. */
    readonly address: string;
    /** Who can sign in first. */
    readonly email: string;
  };
  readonly cloudflare?: {
    readonly accountId?: string;
    readonly accountName?: string;
    readonly zoneId?: string;
    readonly zoneName?: string;
    readonly databaseId?: string;
    /** True once setup starts to create the database, so a run cut short before it has the id still names it. */
    readonly databaseStarted?: boolean;
    /** True after the first deploy. */
    readonly deployed?: boolean;
  };
  /** The app, its owner, and its repository, with each id as the number GitHub's API returns. */
  readonly github?: {
    readonly appId?: number;
    readonly appSlug?: string;
    readonly clientId?: string;
    readonly ownerId?: number;
    readonly ownerLogin?: string;
    readonly installationId?: number;
    readonly repositoryId?: number;
    readonly repositoryName?: string;
  };
  readonly deployToken?: {
    /** Absent while setup creates the token, so a run cut short there still names it. */
    readonly id?: string;
    /** True after the token's value is a secret in the repository. */
    readonly stored: boolean;
  };
  readonly signIn?: {
    /** When the owner's sign-in link stops working, in epoch milliseconds. */
    readonly expiresAt: number;
  };
  readonly attention?: readonly AttentionId[];
  /** What a stopped or repaired run made and can't remove, each with the page that removes it. */
  readonly leftBehind?: readonly { readonly kind: string; readonly name: string; readonly link: string }[];
  /**
   * How many rows of the Progress screen the last run finished. A run that goes on reads it to say where. Whether a step
   * is done is never decided by it.
   */
  readonly finishedRows?: number;
}

/** What the owner settled on, by Review or by flags, which no step changes. */
export type SetupAnswers = NonNullable<RunFile['answers']>;

const FLAG = { type: 'boolean' };
const ID = { type: 'integer' };

/** An object that holds any of these keys and no other. */
const partial = (properties: Record<string, object>): object => closed(properties, Object.keys(properties));

const validate = new Ajv2020({ strict: false }).compile(
  partial({
    answers: closed({
      siteName: TEXT,
      kind: TEXT,
      theme: TEXT,
      themeOptions: { type: 'object', additionalProperties: { type: 'string' } },
      aiPosture: { enum: ['invite', 'decline'] },
      address: TEXT,
      email: TEXT,
    }),
    cloudflare: partial({ accountId: TEXT, accountName: TEXT, zoneId: TEXT, zoneName: TEXT, databaseId: TEXT, databaseStarted: FLAG, deployed: FLAG }),
    github: partial({
      ...{ appId: ID, ownerId: ID, installationId: ID, repositoryId: ID },
      ...{ appSlug: TEXT, clientId: TEXT, ownerLogin: TEXT, repositoryName: TEXT },
    }),
    deployToken: closed({ id: TEXT, stored: FLAG }, ['id']),
    signIn: closed({ expiresAt: ID }),
    attention: { type: 'array', items: { enum: ATTENTION } },
    leftBehind: { type: 'array', items: closed({ kind: TEXT, name: TEXT, link: TEXT }) },
    finishedRows: ID,
  }),
);

/**
 * Reads what a run has learned, which is nothing when no run saved any.
 * @param root - the site's folder
 * @throws CairnError `setup.state-unreadable` when the file can't be read or breaks its schema
 */
export function readRunFile(root: string): Promise<RunFile> {
  return readStateFile<RunFile>(root, RUN_PATH, validate);
}

/**
 * Reads what a run has learned without waiting, for the last drawing of a stopped screen. That drawing can't
 * fail, so a file that can't be read gives nothing.
 * @param root - the site's folder
 */
export function readRunFileNow(root: string): RunFile {
  try {
    const run: unknown = JSON.parse(readFileSync(join(root, RUN_PATH), 'utf8'));
    return validate(run) ? (run as RunFile) : {};
  } catch {
    return {};
  }
}

/**
 * Changes what the run file holds. Wait for one change before starting the next, since each one reads
 * the file and writes it whole.
 * @param root - the site's folder
 * @param change - returns the whole new contents from the saved ones; a key it leaves out or sets to
 *  `undefined` is cleared
 * @returns what the file now holds
 * @throws CairnError `setup.state-unreadable` when the saved file can't be read, and
 *  `setup.inputs-invalid`, naming the key and never its value, when the new contents break the schema.
 *  Neither saves anything
 */
export async function updateRunFile(root: string, change: (run: RunFile) => RunFile): Promise<RunFile> {
  const text = `${JSON.stringify(change(await readRunFile(root)), null, 2)}\n`;
  const run = JSON.parse(text) as RunFile;
  if (!validate(run)) {
    throw new CairnError('setup.inputs-invalid', { message: `Setup didn't save ${RUN_PATH}. The new contents aren't valid: ${describeProblem(validate)}` });
  }
  await placeFile(root, RUN_PATH, text);
  return run;
}

/**
 * Replaces some of what the finished screen says needs attention, and keeps the rest.
 * @param root - the site's folder
 * @param judged - everything the caller looked at, whether it holds or not
 * @param found - the part of it that holds
 */
export async function noteAttention(root: string, judged: readonly AttentionId[], found: readonly AttentionId[]): Promise<void> {
  await updateRunFile(root, (run) => {
    const others = (run.attention ?? []).filter((id) => !judged.includes(id));
    const attention = [...others, ...found];
    return { ...run, attention: attention.length > 0 ? attention : undefined };
  });
}

/**
 * Returns a value that an earlier part of the run saved.
 * @throws CairnError `setup.state-unreadable`, naming the value, when the run file doesn't hold it
 */
export function requireLearned<T>(value: T | undefined, name: string): T {
  if (value === undefined) {
    throw new CairnError('setup.state-unreadable', { message: `${RUN_PATH} has no ${name}. Setup needs it to continue` });
  }
  return value;
}
