// `cairn doctor`, run in process: the runner's verdict, the text and JSON reports, and the command's
// edges. Fixture checks stand in for the real ones, so each rule of the runner and the reports is
// read apart from what any one check inspects. The spawned bin lives in `cli-dist-spawn.test.ts`.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Ajv2020 } from 'ajv/dist/2020.js';
import { afterAll, describe, expect, it } from 'vitest';
import { runCli } from '../../lib/cli/frame.js';
import type { CheckResult, DoctorCheck } from '../../lib/cli/doctor/check.js';
import { CHECK_IDS, CHECKS } from '../../lib/cli/doctor/checks.js';
import { jsonReport, textReport } from '../../lib/cli/doctor/report.js';
import { runDoctor } from '../../lib/cli/doctor/run.js';
import { condition } from '../../lib/diagnostics/conditions.js';

const ROOT = process.cwd();
const DOCTOR_HELP = readFileSync(join(ROOT, 'src/tests/fixtures/cli-help/doctor.txt'), 'utf8');
const validate = new Ajv2020({ strict: false }).compile(JSON.parse(readFileSync(join(ROOT, 'schema/cairn-doctor.schema.json'), 'utf8')));

const made: string[] = [];
afterAll(() => {
  for (const dir of made) rmSync(dir, { recursive: true, force: true });
});

/** A throwaway folder holding `files`. */
function folder(files: Record<string, string> = {}): string {
  const dir = mkdtempSync(join(tmpdir(), 'cairn-doctor-'));
  made.push(dir);
  for (const [path, text] of Object.entries(files)) writeFileSync(join(dir, path), text);
  return dir;
}

/** A folder `cairn doctor` treats as a cairn site, with no Vite config. */
const site = (): string => folder({ 'cairn-site.json': '{}' });

/** A fixture check that settles on `result`. A blocker condition unless `conditionId` names another. */
function fixtureCheck(result: CheckResult, over: Partial<DoctorCheck> = {}): DoctorCheck {
  return {
    id: 'fixture.check',
    condition: 'config.site-record-invalid',
    passTitle: 'Cloudflare bindings are declared',
    skipTitle: 'Cloudflare bindings were not checked',
    needsSite: false,
    run: async () => result,
    ...over,
  };
}

/** A fixture check that settles on `state`, raising a condition of `severity` when it fails. */
function checkAt(state: CheckResult['state'], severity: 'blocker' | 'warning' = 'blocker'): DoctorCheck {
  const conditionId = severity === 'blocker' ? 'config.site-record-invalid' : 'config.observability-off';
  return fixtureCheck({ state, detail: state }, { condition: conditionId });
}

/** The verdict and exit code of a run of `checks` over a fresh site. */
async function verdict(checks: DoctorCheck[]): Promise<[string, number]> {
  const run = await runDoctor(site(), checks);
  return [run.verdict, run.exitCode];
}

describe('the doctor verdict', () => {
  it('ranks CRITICAL over UNKNOWN over WARNING over OK', async () => {
    expect(await verdict([checkAt('pass'), checkAt('unknown'), checkAt('fail', 'warning'), checkAt('fail')])).toEqual(['CRITICAL', 2]);
    expect(await verdict([checkAt('pass'), checkAt('fail', 'warning'), checkAt('unknown')])).toEqual(['UNKNOWN', 3]);
    expect(await verdict([checkAt('pass'), checkAt('skip'), checkAt('fail', 'warning')])).toEqual(['WARNING', 1]);
    expect(await verdict([checkAt('pass'), checkAt('skip'), checkAt('info')])).toEqual(['OK', 0]);
    expect(await verdict([])).toEqual(['UNKNOWN', 3]);
  });
});

describe('the doctor runner', () => {
  it('runs no check in a folder that is not a cairn site', async () => {
    let ran = false;
    const check = fixtureCheck({ state: 'pass' }, { run: async () => ((ran = true), { state: 'pass' }) });
    const run = await runDoctor(folder({ 'package.json': JSON.stringify({ dependencies: { svelte: '5' } }) }), [check]);
    expect(run).toMatchObject({ isSite: false, settled: [], verdict: 'UNKNOWN', exitCode: 3 });
    expect(ran).toBe(false);
  });

  it('treats a package.json that names the engine as a cairn site', async () => {
    const dir = folder({ 'package.json': JSON.stringify({ devDependencies: { '@glw907/cairn-cms': '1' } }) });
    expect((await runDoctor(dir, [])).isSite).toBe(true);
  });

  it('settles a check that needs the site as unknown with the load error, and still runs the rest', async () => {
    const run = await runDoctor(site(), [
      fixtureCheck({ state: 'pass' }, { id: 'reads.files' }),
      fixtureCheck({ state: 'pass' }, { id: 'reads.config', needsSite: true }),
    ]);
    expect(run.settled.map(({ result }) => result.state)).toEqual(['pass', 'unknown']);
    expect(run.settled[1].result.detail).toContain('cairn: no Vite config found');
    expect(run.verdict).toBe('UNKNOWN');
  });

  it('settles a check that throws as unknown with its message', async () => {
    const check = fixtureCheck({ state: 'pass' }, { run: async () => Promise.reject(new Error('cloudflare.config.ts does not load')) });
    const run = await runDoctor(site(), [check]);
    expect(run.settled[0].result).toEqual({ state: 'unknown', detail: 'cloudflare.config.ts does not load' });
  });

  it('ships its checks in report order, with their ids in the same order', () => {
    expect(CHECK_IDS).toEqual([
      'config.site-record',
      'config.site-config',
      'config.observability',
      'config.dependency-floors',
      'config.csrf-trusted-origins',
      'config.no-referrer-blanket',
    ]);
    expect(CHECK_IDS).toEqual(CHECKS.map((check) => check.id));
  });

  it('is documented on the report page with exactly its checks, by the titles they print and the sections they link', () => {
    const page = readFileSync(join(ROOT, 'docs/admin/is-it-working.md'), 'utf8');
    const section = page.split('\n## Find a check by its title\n')[1].split('\n## ')[0];
    const rows = section.split('\n').filter((line) => line.startsWith('| ')).slice(2);
    const cells = rows.map((row) => row.split('|').slice(1, -1).map((cell) => cell.trim()));
    expect(cells.map(([fail, pass, link]) => [fail, pass, /\(#(.+)\)$/.exec(link)?.[1]])).toEqual(
      CHECKS.map((check) => {
        const raised = condition(check.condition);
        return [raised.title, check.passTitle, raised.docsAnchor?.split('#')[1]];
      })
    );
  });
});

describe('the doctor reports', () => {
  it('prints a passing check under its pass title', async () => {
    const run = await runDoctor(site(), [fixtureCheck({ state: 'pass', detail: 'EMAIL and AUTH_DB are declared' })]);
    expect(textReport(run)).toBe(
      'PASS  Cloudflare bindings are declared: EMAIL and AUTH_DB are declared\n\n1 passed, 0 failed, 0 skipped, 0 info, 0 unchecked\n',
    );
  });

  it("prints a failure under its condition's title, then its why, fix, and docs link", async () => {
    const run = await runDoctor(site(), [fixtureCheck({ state: 'fail', detail: 'EMAIL is not declared' })]);
    const bindings = condition('config.site-record-invalid');
    expect(textReport(run)).toBe(
      [
        `FAIL  ${bindings.title}: EMAIL is not declared`,
        '',
        `${bindings.title} failed.`,
        `  Why: ${bindings.why}`,
        `  Fix: ${bindings.remediation}`,
        '  Docs: https://github.com/glw907/cairn-cms/blob/main/docs/admin/is-it-working.md#validate-the-site-record',
        '',
        '0 passed, 1 failed, 0 skipped, 0 info, 0 unchecked',
        '',
      ].join('\n'),
    );
  });

  it('opens each line with its state word and counts each state', async () => {
    const run = await runDoctor(site(), [
      fixtureCheck({ state: 'skip', detail: 'no cloudflare.config.ts' }),
      fixtureCheck({ state: 'info', detail: 'an advisory' }),
      fixtureCheck({ state: 'unknown', detail: 'no node_modules' }),
    ]);
    expect(textReport(run)).toBe(
      [
        'SKIP  Cloudflare bindings were not checked: no cloudflare.config.ts',
        'INFO  Cloudflare bindings are declared: an advisory',
        'UNCHECKED  Cloudflare bindings were not checked: no node_modules',
        '',
        '0 passed, 0 failed, 1 skipped, 1 info, 1 unchecked',
        '',
      ].join('\n'),
    );
  });

  it('writes every state in the shape the schema requires, a failure with its condition and fix', async () => {
    const run = await runDoctor(site(), [
      fixtureCheck({ state: 'pass' }),
      fixtureCheck({ state: 'fail' }),
      fixtureCheck({ state: 'skip' }),
      fixtureCheck({ state: 'info', detail: 'an advisory' }),
      fixtureCheck({ state: 'unknown', detail: 'no node_modules' }),
    ]);
    const report = jsonReport(run, new Date('2026-12-17T00:00:00Z'));
    expect(validate(report), JSON.stringify(validate.errors)).toBe(true);
    expect(report.checks.map(({ state }) => state)).toEqual(['pass', 'fail', 'skip', 'pass', 'unknown']);
    expect(report.checks[1]).toMatchObject({
      condition: 'config.site-record-invalid',
      fix: { url: 'https://github.com/glw907/cairn-cms/blob/main/docs/admin/is-it-working.md#validate-the-site-record' },
    });
    expect(report.checks[3]).toEqual({ checkId: 'fixture.check', state: 'pass', note: 'an advisory' });
    expect(report).toMatchObject({ verdict: 'CRITICAL', exitCode: 2, checkedAt: '2026-12-17T00:00:00.000Z' });
  });
});

describe('cairn doctor', () => {
  it('exits 3 with its help on stderr for an unknown option', async () => {
    const run = await runCli(['doctor', '--nope']);
    expect(run.exitCode).toBe(3);
    expect(run.stdout).toBeUndefined();
    expect(run.stderr?.startsWith("cairn doctor: Unknown option '--nope'")).toBe(true);
    expect(run.stderr?.endsWith(`\n\n${DOCTOR_HELP}`)).toBe(true);
  });

  it('reports UNKNOWN on stderr for a folder that is not a cairn site, in text and in JSON', async () => {
    const dir = folder();
    const text = await runCli(['doctor', dir]);
    expect(text).toEqual({
      exitCode: 3,
      stdout: '0 passed, 0 failed, 0 skipped, 0 info, 0 unchecked\n',
      stderr: `${dir} is not a cairn site: it holds no cairn-site.json and no package.json that names @glw907/cairn-cms\n`,
    });
    const json = await runCli(['doctor', dir, '--json']);
    expect(json.exitCode).toBe(3);
    expect(json.json).toMatchObject({ verdict: 'UNKNOWN', exitCode: 3, dir, checks: [] });
    expect(validate(json.json)).toBe(true);
  });
});
