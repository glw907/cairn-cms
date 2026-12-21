// cairn-cms: the doctor check on the site record and the Cloudflare config built from it. It
// validates `cairn-site.json` first and compares nothing for a record that fails, so the writer
// never meets a record without its `deploy` block. For a valid record it runs the writer setup
// runs, `cloudflareConfig`, with placeholder resources, and reads both its text and the site's
// `cloudflare.config.ts` through Cloudflare's loader, so the two are compared as the same loader
// parses them, by binding name and kind. A binding the writer doesn't write passes. The adapter
// may name the media bucket, so the writer's `MEDIA_BUCKET` takes the adapter's name. The check
// also holds `PUBLIC_ORIGIN` to `deploy.publicOrigin` or a local address, and holds each migrate
// script that applies `AUTH_DB`'s migrations to a folder inside the site.
import { existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { isLocalHost } from '../../dev-flag.js';
import { cloudflareConfig, type CloudflareResources } from '../../scaffold/cloudflare.js';
import { readSiteRecord, SITE_RECORD_FILE, type SiteRecord } from '../../site/record.js';
import type { CloudflareBinding } from '../../vite/cloudflare-config.js';
import type { CheckResult, DoctorCheck } from './check.js';
import { readConfigOrReason } from './cloudflare.js';

/** Placeholder resources for the writer: the check compares binding names and kinds, never these values. */
const PLACEHOLDER: CloudflareResources = {
  workerName: 'cairn-doctor',
  authDatabase: { name: 'cairn-doctor-auth', id: '00000000-0000-4000-8000-000000000000' },
  mediaBucket: 'cairn-doctor-media',
};

/** The binding the writer names the media bucket, which the adapter's `media.bucketBinding` renames. */
const WRITER_MEDIA_BINDING = 'MEDIA_BUCKET';

/** The scripts in `package.json` that apply the auth database's migrations, locally and on deploy. */
const MIGRATE_SCRIPTS = ['migrate', 'migrate:remote'] as const;

/**
 * Fails when `cairn-site.json` is missing or breaks its schema, or when `cloudflare.config.ts` or a
 * migrate script disagrees with what setup writes from the record.
 */
export const siteRecord: DoctorCheck = {
  id: 'config.site-record',
  condition: 'config.site-record-invalid',
  passTitle: 'Site record matches cloudflare.config.ts',
  skipTitle: 'Site record',
  needsSite: true,
  async run({ dir, site }): Promise<CheckResult> {
    const read = readSiteRecord(dir);
    if (read === undefined) return { state: 'fail', detail: `found no ${SITE_RECORD_FILE}` };
    if ('problem' in read) return { state: 'fail', detail: read.problem };
    const actual = await readConfigOrReason(dir);
    if ('reason' in actual) return { state: 'unknown', detail: actual.reason };
    const written = await readWrittenBindings(read.record, dir);
    if ('reason' in written) return { state: 'unknown', detail: written.reason };
    const expected = expectedBindings(written.bindings, site?.mediaBucketBinding);
    const bindings = actual.config.bindings;
    const problems = [
      ...bindingProblems(expected, bindings),
      ...originProblems(read.record, bindings),
      ...migrateProblems(dir, bindings),
    ];
    if (problems.length > 0) return { state: 'fail', detail: problems.join('; ') };
    return { state: 'pass', detail: `${SITE_RECORD_FILE} validates, and cloudflare.config.ts declares each binding cairn reads` };
  },
};

/**
 * The bindings of the config setup writes for `record`, read through the site's own loader. The
 *  text is written to a scratch folder beside a link to the site's `node_modules`, since the loader
 *  resolves `cf/config` from the file's folder and Node won't strip types inside `node_modules`.
 */
async function readWrittenBindings(record: SiteRecord, dir: string): Promise<{ bindings: CloudflareBinding[] } | { reason: string }> {
  const modules = join(dir, 'node_modules');
  if (!existsSync(modules)) return { reason: `${dir} has no node_modules, so cf can't read the config setup writes` };
  const scratch = mkdtempSync(join(tmpdir(), 'cairn-doctor-'));
  try {
    writeFileSync(join(scratch, 'package.json'), '{ "type": "module" }\n');
    writeFileSync(join(scratch, 'cloudflare.config.ts'), cloudflareConfig(record, PLACEHOLDER));
    // A junction needs no privilege on Windows, and the type is ignored elsewhere.
    symlinkSync(modules, join(scratch, 'node_modules'), 'junction');
    const read = await readConfigOrReason(scratch);
    return 'reason' in read ? read : { bindings: read.config.bindings };
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

/**
 * The bindings a site must declare: the writer's, less `PUBLIC_ORIGIN`, which has its own rule, with
 *  the media bucket under the adapter's name, or left out when the adapter declares no media.
 */
function expectedBindings(written: readonly CloudflareBinding[], mediaBinding: string | undefined): CloudflareBinding[] {
  return written.flatMap((binding) => {
    if (binding.binding === 'PUBLIC_ORIGIN') return [];
    if (binding.binding !== WRITER_MEDIA_BINDING) return [binding];
    return mediaBinding === undefined ? [] : [{ ...binding, binding: mediaBinding }];
  });
}

/** One line for each expected binding the config leaves out or declares as another kind. */
function bindingProblems(expected: readonly CloudflareBinding[], actual: readonly CloudflareBinding[]): string[] {
  return expected.flatMap(({ binding, kind }) => {
    const found = actual.find((entry) => entry.binding === binding);
    if (found === undefined) return [`cloudflare.config.ts declares no ${binding} binding, which setup writes with kind ${kind}`];
    if (found.kind !== kind) return [`cloudflare.config.ts declares ${binding} with kind ${found.kind}, where setup writes kind ${kind}`];
    return [];
  });
}

/**
 * One line when `PUBLIC_ORIGIN` is missing, or holds an address that is neither local nor
 *  `deploy.publicOrigin`. A secret holds no value in the config, so it passes.
 */
function originProblems(record: SiteRecord, actual: readonly CloudflareBinding[]): string[] {
  const origin = actual.find((entry) => entry.binding === 'PUBLIC_ORIGIN');
  if (origin === undefined) return ['cloudflare.config.ts declares no PUBLIC_ORIGIN binding'];
  if (origin.kind === 'secret') return [];
  if (origin.kind !== 'text' || origin.value === undefined) {
    return [`cloudflare.config.ts declares PUBLIC_ORIGIN with kind ${origin.kind}, where setup writes kind text`];
  }
  if (!URL.canParse(origin.value)) return [`PUBLIC_ORIGIN in cloudflare.config.ts is ${JSON.stringify(origin.value)}, which isn't a URL`];
  const url = new URL(origin.value);
  if (isLocalHost(url.hostname)) return [];
  const recorded = record.deploy.publicOrigin;
  if (URL.canParse(recorded) && new URL(recorded).origin === url.origin) return [];
  return [`PUBLIC_ORIGIN in cloudflare.config.ts is ${origin.value}, but deploy.publicOrigin in ${SITE_RECORD_FILE} is ${recorded}`];
}

/**
 * Lines for the migrate scripts in `package.json`: one when neither script applies migrations to
 *  `AUTH_DB`'s id, and one for each `--dir` it names outside the site. A config with no `AUTH_DB` id
 *  has already failed on the binding, so it adds nothing here.
 */
function migrateProblems(dir: string, actual: readonly CloudflareBinding[]): string[] {
  const id = actual.find((entry) => entry.binding === 'AUTH_DB')?.id;
  if (id === undefined) return [];
  const scripts = readScripts(dir);
  const applies = MIGRATE_SCRIPTS.flatMap((name) =>
    readApplies(scripts[name] ?? '').flatMap((apply) => (apply.id === id ? [{ name, folder: apply.folder }] : []))
  );
  if (applies.length === 0) {
    return [`no migrate or migrate:remote script in package.json applies migrations to AUTH_DB's database ${id}`];
  }
  return applies.flatMap(({ name, folder }) => {
    if (folder === undefined) return [];
    const path = relative(dir, resolve(dir, folder));
    if (path !== '..' && !path.startsWith(`..${sep}`) && !isAbsolute(path)) return [];
    return [`the ${name} script in package.json applies AUTH_DB's migrations from ${folder}, which is outside the site`];
  });
}

/** The `scripts` of the site's `package.json`, or none when the file or the field is missing. */
function readScripts(dir: string): Record<string, string> {
  const path = join(dir, 'package.json');
  if (!existsSync(path)) return {};
  const scripts: unknown = (JSON.parse(readFileSync(path, 'utf8')) as { scripts?: unknown }).scripts;
  if (typeof scripts !== 'object' || scripts === null) return {};
  return Object.fromEntries(Object.entries(scripts).filter((entry): entry is [string, string] => typeof entry[1] === 'string'));
}

/** Each `cf d1 migrations apply <id>` in a script, with the folder its `--dir` names, if any. */
function readApplies(script: string): Array<{ id: string; folder?: string }> {
  return [...script.matchAll(/\bcf d1 migrations apply\s+(\S+)([^&|;]*)/g)].map((match) => {
    const folder = /--dir(?:=|\s+)(\S+)/.exec(match[2])?.[1]?.replace(/^['"]|['"]$/g, '');
    return folder === undefined ? { id: match[1] } : { id: match[1], folder };
  });
}
