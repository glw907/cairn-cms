// cairn-cms: every GitHub Actions workflow must parse as YAML. GitHub reports an unparseable
// workflow as a run that fails with no jobs, no failed step, and no log, so `gh run view
// --log-failed` answers "log not found" and the cause is invisible from the run page. Nothing else
// in the suite reads these files, so a syntax error reaches `main` and takes the whole workflow
// offline rather than failing one gate.
//
// The 2026-08-05 instance: a step name was written `- name: Gate self-test: the markers ARE
// present ...`. An unquoted colon-and-space inside a plain scalar is a mapping indicator, so both
// e2e.yml and create-site.yml stopped parsing and both went dark in the same push. Quoting the value
// fixes it; this test is what catches the next one.
import { describe, it, expect } from 'vitest';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, resolve } from 'node:path';
import { parse } from 'yaml';
import { siteFiles } from '../../lib/scaffold/index.js';
import type { SiteRecord } from '../../lib/site/record.js';

const REPO_ROOT = resolve(__dirname, '../../..');
const WORKFLOW_DIR = resolve(REPO_ROOT, '.github/workflows');

function workflowFiles(): string[] {
  return readdirSync(WORKFLOW_DIR).filter((name) => name.endsWith('.yml') || name.endsWith('.yaml'));
}

describe('.github/workflows', () => {
  it('holds at least one workflow, so a bad path cannot make this suite vacuous', () => {
    expect(workflowFiles().length).toBeGreaterThan(0);
  });

  it.each(workflowFiles())('%s parses as YAML and declares jobs', (name) => {
    const source = readFileSync(resolve(WORKFLOW_DIR, name), 'utf8');
    const parsed = parse(source) as { jobs?: Record<string, unknown> } | null;
    expect(parsed, `${name} parsed to nothing`).toBeTruthy();
    // A workflow whose `jobs` key went missing still parses, and still runs nothing.
    expect(Object.keys(parsed?.jobs ?? {}).length, `${name} declares no jobs`).toBeGreaterThan(0);
  });
});

// The pins below keep a workflow edit from weakening what CI proves. Each reads the parsed
// workflows, so a comment or a reformat cannot satisfy or break one.

interface Step {
  name?: string;
  run?: string;
  if?: string;
  shell?: string;
  uses?: string;
  with?: Record<string, unknown>;
  'continue-on-error'?: unknown;
}

interface Job {
  if?: unknown;
  'continue-on-error'?: unknown;
  uses?: string;
  'timeout-minutes'?: unknown;
  steps?: Step[];
}

interface Workflow {
  on?: unknown;
  true?: unknown;
  jobs?: Record<string, Job>;
}

interface CiGreen {
  expected: string[];
  judgedWhenPresent: string[];
  neverOnPullRequest: string[];
  ignorePrefixes: string[];
}

function loadWorkflow(name: string): Workflow {
  return parse(readFileSync(resolve(WORKFLOW_DIR, name), 'utf8')) as Workflow;
}

/** The workflow's trigger map, tolerating a YAML 1.1 reading of `on` as the boolean `true`. */
function triggers(workflow: Workflow): Record<string, unknown> {
  const raw = workflow.on ?? workflow.true;
  if (typeof raw === 'string') return { [raw]: null };
  if (Array.isArray(raw)) return Object.fromEntries(raw.map((name: string) => [name, null]));
  return (raw ?? {}) as Record<string, unknown>;
}

/** Names every job that sets no `timeout-minutes`. */
function jobsWithoutTimeout(name: string): string[] {
  const missing: string[] = [];
  for (const [jobId, job] of Object.entries(loadWorkflow(name).jobs ?? {})) {
    if (typeof job['timeout-minutes'] !== 'number') missing.push(`${name}:${jobId}`);
  }
  return missing;
}

describe('every job is bounded', () => {
  it.each(workflowFiles())('%s sets timeout-minutes on every job it runs', (name) => {
    expect(jobsWithoutTimeout(name)).toEqual([]);
  });
});

describe('.github/ci-green.json classifies every workflow by trigger shape', () => {
  const green = JSON.parse(readFileSync(resolve(REPO_ROOT, '.github/ci-green.json'), 'utf8')) as CiGreen;
  const asName = (path: string): string => basename(path);

  it('lists every workflow file in exactly one class', () => {
    const listed = [...green.expected, ...green.judgedWhenPresent, ...green.neverOnPullRequest].map(asName);
    expect([...new Set(listed)].sort()).toEqual(workflowFiles().sort());
    expect(listed.length).toBe(new Set(listed).size);
  });

  it('gives each expected workflow a bare pull_request trigger with no path filter', () => {
    for (const path of green.expected) {
      // A bare `pull_request:` key parses as null, so a missing key (undefined) fails here.
      expect(triggers(loadWorkflow(asName(path))).pull_request, path).toBeNull();
    }
  });

  it('gives each judged-when-present workflow a pull_request trigger with a paths filter', () => {
    for (const path of green.judgedWhenPresent) {
      const pullRequest = triggers(loadWorkflow(asName(path))).pull_request as { paths?: unknown } | undefined;
      expect(Array.isArray(pullRequest?.paths) && pullRequest.paths.length > 0, path).toBe(true);
    }
  });

  it('keeps pull_request off every never-on-pull-request workflow', () => {
    for (const path of green.neverOnPullRequest) {
      expect(Object.keys(triggers(loadWorkflow(asName(path)))), path).not.toContain('pull_request');
    }
  });

  it('ignores no path prefix, so every path counts', () => {
    expect(green.ignorePrefixes).toEqual([]);
  });
});

describe('the test jobs keep their gates and report their retries', () => {
  const TEST_WORKFLOWS = ['test.yml', 'e2e.yml', 'design.yml'];
  // The workflows that gate a pull_request.
  const PR_WORKFLOWS = TEST_WORKFLOWS;
  const TEST_STEP = /\bnpm\b[^\n]*\btest\b/;
  const stepsOf = (name: string): Step[] =>
    Object.values(loadWorkflow(name).jobs ?? {}).flatMap((job) => job.steps ?? []);
  const isRetriesStep = (step: Step): boolean => (step.run ?? '').includes('scripts/ci/retries-notice.mjs');

  it.each(TEST_WORKFLOWS)('%s sets continue-on-error on no step', (name) => {
    for (const step of stepsOf(name)) {
      expect(step, step.name ?? step.run ?? step.uses).not.toHaveProperty('continue-on-error');
    }
  });

  it.each(TEST_WORKFLOWS)('%s sets continue-on-error on no job', (name) => {
    for (const [jobId, job] of Object.entries(loadWorkflow(name).jobs ?? {})) {
      expect(job, `${name}:${jobId}`).not.toHaveProperty('continue-on-error');
    }
  });

  it.each(TEST_WORKFLOWS)('%s sets shell: bash on any test step that pipes', (name) => {
    // The default `bash -e {0}` has no pipefail, so a failing test in a pipeline would pass.
    for (const step of stepsOf(name).filter((s) => TEST_STEP.test(s.run ?? '') && (s.run ?? '').includes('|'))) {
      expect(step.shell, step.run).toBe('bash');
    }
  });

  it.each(TEST_WORKFLOWS)('%s runs one retries step, under if: always(), after the steps that write its report', (name) => {
    for (const [jobId, job] of Object.entries(loadWorkflow(name).jobs ?? {})) {
      const steps = job.steps ?? [];
      const retries = steps.filter(isRetriesStep);
      if (retries.length === 0) continue;
      expect(retries, `${name}:${jobId}`).toHaveLength(1);
      expect(retries[0].if, `${name}:${jobId}`).toBe('always()');
      const retriesAt = steps.indexOf(retries[0]);
      // The steps that write a report are the ones that name a reporter; later steps run other tools.
      const lastReportingAt = steps.reduce((last, s, at) => ((s.run ?? '').includes('--reporter=') ? at : last), -1);
      expect(retriesAt, `${name}:${jobId}`).toBeGreaterThan(lastReportingAt);
    }
  });

  it('puts a retries step in the test, e2e, and design jobs', () => {
    for (const name of TEST_WORKFLOWS) {
      expect(stepsOf(name).filter(isRetriesStep), name).toHaveLength(1);
    }
  });

  it('splits the test chain into exactly the scripts npm test runs', () => {
    const scripts = (JSON.parse(readFileSync(resolve(REPO_ROOT, 'package.json'), 'utf8')) as {
      scripts: Record<string, string>;
    }).scripts;
    const chain = scripts.test.split('&&').map((part) => /^\s*npm run ([\w:-]+)\s*$/.exec(part)?.[1]);
    expect(chain.every((script) => script !== undefined)).toBe(true);
    const steps = stepsOf('test.yml').map((s) => s.run ?? '');
    expect(steps.some((run) => /^npm test(?! -w)\b/m.test(run)), 'a bare npm test would skip the reporters').toBe(false);
    const split = steps
      .map((run) => /^npm run (test:node-projects|test:component) -- (.+)$/m.exec(run))
      .filter((match): match is RegExpExecArray => match !== null);
    expect(split.map((match) => match[1])).toEqual(chain);
    for (const match of split) {
      expect(match[2]).toContain('--reporter=default');
      // Naming a reporter replaces Vitest's resolved set, which on Actions would have included this one.
      expect(match[2]).toContain('--reporter=github-actions');
      expect(match[2]).toContain('--reporter=./scripts/ci/vitest-retry-reporter.mjs');
    }
  });

  it.each(PR_WORKFLOWS)('%s has no job or step whose if: skips a pull_request run', (name) => {
    // A condition that names the pull_request event is how a gate gets turned off for exactly the
    // runs that exist to judge a change before it merges.
    for (const [jobId, job] of Object.entries(loadWorkflow(name).jobs ?? {})) {
      expect(String(job.if ?? ''), `${name}:${jobId}`).not.toContain('pull_request');
      for (const step of job.steps ?? []) {
        expect(String(step.if ?? ''), `${name}:${jobId}:${step.name ?? step.run ?? step.uses}`).not.toContain('pull_request');
      }
    }
  });

  it.each(PR_WORKFLOWS)('%s ends no test step line in || true', (name) => {
    for (const step of stepsOf(name).filter((s) => TEST_STEP.test(s.run ?? ''))) {
      for (const line of (step.run ?? '').split('\n')) {
        expect(line.trim(), step.name ?? step.run).not.toMatch(/\|\|\s*true\s*$/);
      }
    }
  });

  it('adds the json reporter on every Playwright run', () => {
    const runs = [...stepsOf('e2e.yml'), ...stepsOf('design.yml')]
      .map((s) => s.run ?? '')
      .filter((run) => run.includes('test:e2e'));
    expect(runs.length).toBeGreaterThanOrEqual(3);
    for (const run of runs) expect(run).toMatch(/--reporter=dot(,html|,blob)?,json\b/);
  });
});

describe('publish.yml gates a candidate before it reaches next', () => {
  type PublishStep = Step & { env?: Record<string, string> };
  type PublishJob = Job & {
    permissions?: Record<string, string>;
    environment?: string;
    needs?: string | string[];
    steps?: PublishStep[];
  };
  const jobs = (loadWorkflow('publish.yml').jobs ?? {}) as Record<string, PublishJob>;
  const publishJobs = ['publish', 'publish-dev', 'publish-create'];
  const PACKAGES = ['@glw907/cairn-cms', '@glw907/cairn-cms-dev', 'create-cairn-site'];
  const MANIFESTS = ['package.json', 'packages/cairn-cms-dev/package.json', 'packages/create-cairn-site/package.json'];
  const promoteScript = (jobs.promote?.steps ?? []).map((s) => s.run ?? '').find((run) => run.includes('dist-tag add')) ?? '';

  it('maps a prerelease to gate in each publish job and none to next', () => {
    for (const id of publishJobs) {
      const script = (jobs[id].steps ?? []).map((s) => s.run ?? '').join('\n');
      expect(script, id).toContain('*-*) TAG=gate ;;');
      expect(script, id).not.toMatch(/\*-\*\)\s*TAG=next/);
    }
  });

  it('admits only a published release or a snapshot dispatch to each publish job', () => {
    for (const id of publishJobs) {
      expect(jobs[id].if, id).toBe("github.event_name == 'release' || inputs.snapshot != ''");
    }
  });

  it('keeps a snapshot on main, on a dev version of the manifests, with no tag mapping to latest', () => {
    const dispatch = (loadWorkflow('publish.yml') as Workflow & {
      on?: { workflow_dispatch?: { inputs?: Record<string, { required?: boolean }> } };
    }).on?.workflow_dispatch?.inputs;
    expect(dispatch?.snapshot?.required).toBe(false);
    const guard = (jobs.build.steps ?? []).find((s) => (s.run ?? '').includes('refs/heads/main'));
    expect(guard?.run).toContain('-dev\\.[0-9]+$');
    expect(guard?.if).toBe("github.event_name == 'workflow_dispatch'");
    const stamp = (jobs.build.steps ?? []).find((s) => (s.run ?? '').includes('npm pkg set'));
    expect(stamp?.if).toBe("github.event_name == 'workflow_dispatch'");
    for (const id of publishJobs) {
      const publish = (jobs[id].steps ?? []).find((s) => (s.run ?? '').includes('npm publish'));
      expect(publish?.run, id).toContain('VERSION="${SNAPSHOT:-${GITHUB_REF_NAME#v}}"');
      expect(publish?.run, id).toContain('*-*) TAG=gate ;;');
    }
  });

  it('fails a snapshot fast in ci-green when promote is also set, and packs with npm pack alone', () => {
    const early = (jobs['ci-green'].steps ?? [])[0];
    expect(early?.if).toBe("inputs.snapshot != ''");
    expect(early?.run).toContain('set snapshot or promote, not both');
    const pack = (jobs.build.steps ?? []).find((s) => s.name === 'Pack the three tarballs');
    expect(pack?.run).toContain('npm pack --ignore-scripts');
    expect(pack?.run).not.toMatch(/template/);
  });

  it('grants id-token to the publishing jobs and promote only, each under the npm-publish environment', () => {
    const workflow = loadWorkflow('publish.yml') as Workflow & { permissions?: Record<string, string> };
    expect(workflow.permissions).toEqual({ contents: 'read' });
    const holders = Object.entries(jobs)
      .filter(([, job]) => job.permissions?.['id-token'] === 'write')
      .map(([id]) => id);
    expect(holders.sort()).toEqual([...publishJobs, 'promote'].sort());
    for (const id of holders) expect(jobs[id].environment, id).toBe('npm-publish');
    for (const id of ['ci-green', 'build', 'verdict']) expect(jobs[id].permissions?.['id-token'], id).toBeUndefined();
    expect(jobs['ci-green'].permissions?.checks).toBe('read');
  });

  it('chains ci-green, build, the publish jobs, verdict, and promote; no id-token job installs', () => {
    expect(jobs.build.needs).toBe('ci-green');
    for (const id of publishJobs) expect([jobs[id].needs].flat(), id).toContain('build');
    expect(jobs.promote.needs).toBe('verdict');
    for (const [id, job] of Object.entries(jobs)) {
      if (job.permissions?.['id-token'] !== 'write') continue;
      const steps = job.steps ?? [];
      expect(steps.some((s) => /npm ci|bounded-install/.test(`${s.run ?? ''}${s.uses ?? ''}`)), id).toBe(false);
    }
    for (const id of publishJobs) {
      const publishes = (jobs[id].steps ?? []).map((s) => s.run ?? '').filter((run) => run.includes('npm publish'));
      expect(publishes.length, id).toBe(1);
      expect(publishes[0], id).toMatch(/npm publish "\$TGZ" --ignore-scripts /);
    }
  });

  it('publishes the launcher as publish-dev does, once the engine and the dev backend are out', () => {
    expect(jobs['publish-create'].needs).toEqual(['build', 'publish', 'publish-dev']);
    const renamed = JSON.stringify(jobs['publish-dev'])
      .replaceAll('glw907-cairn-cms-dev-', 'create-cairn-site-')
      .replaceAll('@glw907/cairn-cms-dev', 'create-cairn-site');
    expect({ ...jobs['publish-create'], needs: 'build' }).toEqual(JSON.parse(renamed));
  });

  it('stamps and packs every published package', () => {
    const script = (needle: string) => (jobs.build.steps ?? []).find((s) => (s.run ?? '').includes(needle))?.run ?? '';
    for (const dir of MANIFESTS.slice(1).map((path) => dirname(path))) {
      expect(script('npm pkg set').split('\n')).toContain(`npm pkg set "version=$SNAPSHOT" --prefix ${dir}`);
      expect(script('npm pack')).toContain(`(cd ${dir} && npm pack `);
    }
  });

  it('pins every third-party action by a 40-hex commit sha', () => {
    const uses = Object.values(jobs)
      .flatMap((job) => job.steps ?? [])
      .map((s) => s.uses ?? '')
      .filter((u) => u !== '' && !u.startsWith('./'));
    expect(uses.length).toBeGreaterThan(0);
    for (const u of uses) expect(u).toMatch(/@[0-9a-f]{40}$/);
  });

  it('checks out only the two gate scripts in verdict, with a sha-pinned setup-node and no expression in its script', () => {
    const steps = jobs.verdict.steps ?? [];
    const checkout = steps.find((s) => (s.uses ?? '').startsWith('actions/checkout'));
    expect(String(checkout?.with?.['sparse-checkout']).split('\n').filter(Boolean)).toEqual([
      'scripts/gate/verdict.mjs',
      'scripts/gate/record.mjs'
    ]);
    expect(checkout?.with?.['sparse-checkout-cone-mode']).toBe(false);
    expect(steps.some((s) => /^actions\/setup-node@[0-9a-f]{40}$/.test(s.uses ?? ''))).toBe(true);
    const script = steps.map((s) => s.run ?? '').join('\n');
    expect(script).toContain('node scripts/gate/verdict.mjs "$PROMOTE_VERSION"');
    expect(script).not.toContain('${{');
    expect(steps.some((s) => /npm ci|bounded-install/.test(`${s.run ?? ''}${s.uses ?? ''}`))).toBe(false);
  });

  it('declares the promote job with job-level OIDC, no install, and next for each package', () => {
    const promote = jobs.promote;
    expect(promote.if).toBe("github.event_name == 'workflow_dispatch' && inputs.promote != ''");
    expect(promote.permissions?.['id-token']).toBe('write');
    const steps = promote.steps ?? [];
    expect(steps.some((s) => /npm ci|bounded-install/.test(`${s.run ?? ''}${s.uses ?? ''}`))).toBe(false);
    expect(steps.some((s) => (s.uses ?? '').startsWith('actions/checkout'))).toBe(false);
    expect(promoteScript).not.toContain('${{');
    const adds = [...promoteScript.matchAll(/npm dist-tag add "([^"@]*@?[^"@]+)@\$V" next/g)].map((m) => m[1]);
    expect(adds).toEqual(PACKAGES);
  });

  it('pins every npm install step to exactly 11.21.1', () => {
    const installs = Object.values(jobs)
      .flatMap((job) => job.steps ?? [])
      .filter((s) => (s.run ?? '').startsWith('npm install -g npm@'));
    // One per job that publishes or promotes; build and verdict use the runner's npm.
    expect(installs.length).toBe(4);
    for (const step of installs) expect(step.run).toBe('npm install -g npm@11.21.1');
  });

  describe('ci-green under bash with a stub gh', () => {
    const script = (jobs['ci-green']?.steps ?? []).map((s) => s.run ?? '').join('\n');

    // The stub answers each check name from CHECKS_DIR/<name>.<n>.json, n counting calls for that
    // name and sticking at the last file; a name with no file answers an empty list.
    function run(
      ref: string,
      checks: Record<string, object[][]>,
      deadline = 3
    ): { status: number | null; out: string } {
      const dir = mkdtempSync(resolve(tmpdir(), 'ci-green-'));
      for (const [name, sequence] of Object.entries(checks)) {
        sequence.forEach((runs, at) => writeFileSync(resolve(dir, `${name}.${at}.json`), JSON.stringify({ check_runs: runs })));
      }
      const stub = resolve(dir, 'gh');
      writeFileSync(
        stub,
        [
          '#!/bin/bash',
          'name=$(printf "%s" "$2" | sed -E "s/.*check_name=([^&]*).*/\\1/")',
          'n=0; [ -f "$CHECKS_DIR/$name.count" ] && n=$(cat "$CHECKS_DIR/$name.count")',
          'echo $((n + 1)) > "$CHECKS_DIR/$name.count"',
          'f="$CHECKS_DIR/$name.$n.json"',
          'while [ ! -f "$f" ] && [ "$n" -gt 0 ]; do n=$((n - 1)); f="$CHECKS_DIR/$name.$n.json"; done',
          '[ -f "$f" ] && cat "$f" || echo \'{"check_runs":[]}\''
        ].join('\n')
      );
      chmodSync(stub, 0o755);
      const result = spawnSync('bash', ['-e', '-c', script], {
        encoding: 'utf8',
        env: {
          PATH: `${dir}:${process.env.PATH}`,
          CHECKS_DIR: dir,
          GITHUB_REF_NAME: ref,
          GITHUB_REPOSITORY: 'o/r',
          GITHUB_SHA: 'abc',
          CI_GREEN_DEADLINE: String(deadline),
          CI_GREEN_POLL: '1'
        }
      });
      return { status: result.status, out: `${result.stdout}${result.stderr}` };
    }
    const done = (id: number, conclusion: string) => ({ id, status: 'completed', conclusion });
    const going = (id: number) => ({ id, status: 'in_progress', conclusion: null });
    // The two theme jobs green, for a test about another check run.
    const themes = { 'theme-tests': [[done(3, 'success')]], 'theme-catalog': [[done(4, 'success')]] };

    it('passes a candidate once test goes from in progress to success', () => {
      const r = run('v1.0.0-rc.1', { test: [[going(1)], [done(1, 'success')]], ...themes });
      expect(r.status, r.out).toBe(0);
    });

    it('fails when test concludes in failure', () => {
      const r = run('v1.0.0-rc.1', { test: [[done(1, 'failure')]], ...themes });
      expect(r.status).not.toBe(0);
      expect(r.out).toContain("'test' concluded 'failure'");
    });

    it('fails when theme-catalog concludes in failure, though test passed', () => {
      const r = run('v1.0.0-rc.1', {
        test: [[done(1, 'success')]],
        'theme-tests': [[done(3, 'success')]],
        'theme-catalog': [[done(4, 'failure')]]
      });
      expect(r.status).not.toBe(0);
      expect(r.out).toContain("'theme-catalog' concluded 'failure'");
    });

    it('fails at its deadline while theme-tests has no check run', () => {
      const r = run('v1.0.0-rc.1', { test: [[done(1, 'success')]], 'theme-catalog': [[done(4, 'success')]] }, 2);
      expect(r.status).not.toBe(0);
      expect(r.out).toContain('were not green');
    });

    it('requires e2e for a stable and passes when all are green', () => {
      expect(run('v1.0.0', { test: [[done(1, 'success')]], ...themes }, 2).status).not.toBe(0);
      const r = run('v1.0.0', { test: [[done(1, 'success')]], ...themes, e2e: [[done(2, 'success')]] });
      expect(r.status, r.out).toBe(0);
    });

    it('judges a rerun by its newest run, not the failed one before it', () => {
      const r = run('v1.0.0-rc.1', { test: [[done(1, 'failure'), done(5, 'success')]], ...themes });
      expect(r.status, r.out).toBe(0);
      expect(run('v1.0.0-rc.1', { test: [[done(5, 'failure'), done(1, 'success')]], ...themes }).status).not.toBe(0);
    });

    it('fails at its deadline while a check is still running', () => {
      const r = run('v1.0.0-rc.1', { test: [[going(1)]], ...themes }, 2);
      expect(r.status).not.toBe(0);
      expect(r.out).toContain('were not green');
    });
  });

  describe('the build ref check under bash', () => {
    const script = (jobs.build?.steps ?? []).find((s) => (s.name ?? '').startsWith('The tag names'))?.run ?? '';

    function run(ref: string, versions: string[]): { status: number | null; out: string } {
      const dir = mkdtempSync(resolve(tmpdir(), 'build-ref-'));
      MANIFESTS.forEach((path, at) => {
        mkdirSync(dirname(resolve(dir, path)), { recursive: true });
        writeFileSync(resolve(dir, path), JSON.stringify({ version: versions[at] }));
      });
      const result = spawnSync('bash', ['-e', '-c', script], {
        encoding: 'utf8',
        cwd: dir,
        env: { PATH: process.env.PATH, GITHUB_REF_NAME: ref }
      });
      return { status: result.status, out: `${result.stdout}${result.stderr}` };
    }

    it('passes when the tag is v plus the version in every manifest', () => {
      expect(run('v0.99.0-rc.3', MANIFESTS.map(() => '0.99.0-rc.3')).status).toBe(0);
    });

    it('fails when any one manifest disagrees with the tag', () => {
      for (let at = 0; at < MANIFESTS.length; at += 1) {
        const versions = MANIFESTS.map(() => '0.99.0-rc.3');
        versions[at] = '0.0.0';
        const r = run('v0.99.0-rc.3', versions);
        expect(r.status, `manifest ${at}`).not.toBe(0);
        expect(r.out).toContain('0.0.0');
      }
    });
  });

  it('passes actionlint over every workflow', () => {
    // go is required, not optional: a missing toolchain fails here rather than skipping.
    const result = spawnSync('go', ['run', 'github.com/rhysd/actionlint/cmd/actionlint@v1.7.12'], {
      encoding: 'utf8',
      cwd: REPO_ROOT
    });
    expect(result.error, 'go is not on PATH').toBeUndefined();
    // A cold module cache prints "go: downloading" progress on stderr; only findings count.
    const findings = `${result.stdout}${result.stderr}`
      .split('\n')
      .filter((line) => line !== '' && !line.startsWith('go: downloading '));
    expect(findings).toEqual([]);
    expect(result.status).toBe(0);
  }, 120_000);

  it('passes actionlint over the two workflows siteFiles writes into a made site', () => {
    // These are not under .github/workflows, so the run above never sees them, and
    // deploy.yml carries the Cloudflare token to every new site.
    const record = JSON.parse(
      readFileSync(resolve(REPO_ROOT, 'examples/showcase/cairn-site.json'), 'utf8')
    ) as SiteRecord;
    const site = mkdtempSync(resolve(tmpdir(), 'made-site-workflows-'));
    const workflows = siteFiles(record).filter((file) => file.path.startsWith('.github/workflows/'));
    expect(workflows.map((file) => file.path).sort()).toEqual([
      '.github/workflows/check.yml',
      '.github/workflows/deploy.yml'
    ]);
    for (const file of workflows) {
      mkdirSync(dirname(resolve(site, file.path)), { recursive: true });
      writeFileSync(resolve(site, file.path), file.text ?? '');
    }
    const result = spawnSync(
      'go',
      [
        'run',
        'github.com/rhysd/actionlint/cmd/actionlint@v1.7.12',
        ...workflows.map((file) => resolve(site, file.path))
      ],
      { encoding: 'utf8', cwd: REPO_ROOT }
    );
    expect(result.error, 'go is not on PATH').toBeUndefined();
    const findings = `${result.stdout}${result.stderr}`
      .split('\n')
      .filter((line) => line !== '' && !line.startsWith('go: downloading '));
    expect(findings).toEqual([]);
    expect(result.status).toBe(0);
  }, 120_000);

  describe('the promote script under bash with a stub npm', () => {
    // The stub logs every call; `view` prints the version unless the package is in MISSING.
    function run(version: string, missing = ''): { status: number | null; calls: string[]; out: string } {
      const dir = mkdtempSync(resolve(tmpdir(), 'promote-'));
      const log = resolve(dir, 'calls.log');
      writeFileSync(log, '');
      const stub = resolve(dir, 'npm');
      writeFileSync(
        stub,
        [
          '#!/bin/bash',
          'echo "$*" >> "$NPM_LOG"',
          'if [ "$1" = view ]; then',
          '  pkg="${2%@*}"',
          '  [ "$pkg" = "$MISSING" ] && exit 1',
          '  echo "${2##*@}"',
          'fi',
          'if [ "$1" = dist-tag ] && [ "$2" = ls ]; then echo "tags of $3"; fi',
          'exit 0'
        ].join('\n')
      );
      chmodSync(stub, 0o755);
      const result = spawnSync('bash', ['-e', '-c', promoteScript], {
        encoding: 'utf8',
        env: { PATH: `${dir}:${process.env.PATH}`, PROMOTE_VERSION: version, NPM_LOG: log, MISSING: missing }
      });
      const calls = readFileSync(log, 'utf8').split('\n').filter(Boolean);
      return { status: result.status, calls, out: result.stdout };
    }
    const adds = (calls: string[]) => calls.filter((c) => c.startsWith('dist-tag add'));

    it('refuses a stable version and moves nothing', () => {
      const r = run('0.99.0');
      expect(r.status).not.toBe(0);
      expect(adds(r.calls)).toEqual([]);
    });

    it('refuses when one package lacks the version, moves nothing, and prints every tag state', () => {
      const r = run('0.99.0-rc.3', '@glw907/cairn-cms-dev');
      expect(r.status).not.toBe(0);
      expect(adds(r.calls)).toEqual([]);
      for (const pkg of PACKAGES) expect(r.out).toContain(`tags of ${pkg}`);
    });

    it('prints every package dist-tags before the first dist-tag add', () => {
      const r = run('0.99.0-rc.3');
      const firstAdd = r.calls.findIndex((c) => c.startsWith('dist-tag add'));
      const lsBefore = r.calls.slice(0, firstAdd).filter((c) => c.startsWith('dist-tag ls'));
      expect(lsBefore).toEqual(PACKAGES.map((p) => `dist-tag ls ${p}`));
    });

    it('moves every package to next, engine first, and touches no latest', () => {
      const r = run('0.99.0-rc.3');
      expect(r.status).toBe(0);
      expect(adds(r.calls)).toEqual([
        'dist-tag add @glw907/cairn-cms@0.99.0-rc.3 next',
        'dist-tag add @glw907/cairn-cms-dev@0.99.0-rc.3 next',
        'dist-tag add create-cairn-site@0.99.0-rc.3 next'
      ]);
    });
  });
});

describe('the theme checks run in their own jobs, which every release waits on', () => {
  const jobs = loadWorkflow('test.yml').jobs ?? {};
  const jobSteps = (job: string) => jobs[job]?.steps ?? [];

  it.each([
    ['theme-tests', 'npm run test:theme'],
    ['theme-catalog', 'npm run check:theme -- --catalog'],
    ['theme-catalog', 'npm run test:catalog']
  ])('runs in %s: %s, with no condition, after that job\'s showcase install', (job, run) => {
    const steps = jobSteps(job);
    const install = steps.findIndex((step) => step.with?.command === 'npm ci --prefix examples/showcase');
    const at = steps.findIndex((step) => step.run === run);
    expect(install, job).toBeGreaterThanOrEqual(0);
    expect(at, run).toBeGreaterThan(install);
    expect(steps[at]).not.toHaveProperty('if');
  });

  it('runs no theme step in the test job', () => {
    const runs = jobSteps('test').map((step) => step.run ?? '');
    expect(runs.filter((run) => /test:theme|check:theme|test:catalog/.test(run))).toEqual([]);
  });

  it('clones the full history in every job', () => {
    for (const job of Object.keys(jobs)) {
      const checkout = jobSteps(job).find((step) => (step.uses ?? '').startsWith('actions/checkout'));
      expect(checkout?.with?.['fetch-depth'], job).toBe(0);
    }
  });

  it('runs the version-rise check in the test job over the event range', () => {
    const rise = jobSteps('test').find(
      (step) => step.run === 'node scripts/catalog/version-rise.mjs --range "$BASE..HEAD"'
    ) as Step & { env?: Record<string, string> };
    expect(rise, 'the version-rise step').toBeDefined();
    expect(rise.env?.BASE).toBe(
      "${{ github.event_name == 'pull_request' && github.event.pull_request.base.sha || github.event.before }}"
    );
    // A push that creates a branch carries an all-zeros `before`, which names no commit.
    expect(rise.if).toBe("github.event.before != '0000000000000000000000000000000000000000'");
  });

  it('keeps ci-green waiting on the three test.yml check runs for a candidate and a stable', () => {
    const run = loadWorkflow('publish.yml').jobs?.['ci-green']?.steps?.map((step) => step.run ?? '').join('\n') ?? '';
    expect(run).toContain('NAMES="test theme-tests theme-catalog"');
    expect(run).toContain('NAMES="test theme-tests theme-catalog e2e"');
  });

  it('names every test.yml job in both ci-green lists, so a renamed job cannot leave a release waiting', () => {
    const run = loadWorkflow('publish.yml').jobs?.['ci-green']?.steps?.map((step) => step.run ?? '').join('\n') ?? '';
    const lists = [...run.matchAll(/NAMES="([^"]*)"/g)].map((match) => match[1].split(' '));
    expect(lists).toHaveLength(2);
    for (const names of lists) expect(names).toEqual(expect.arrayContaining(Object.keys(jobs)));
  });
});

describe('catalog.yml proves a publish on a pull request and publishes for real from main', () => {
  type CatalogStep = Step & { env?: Record<string, string> };
  type CatalogJob = Job & {
    environment?: unknown;
    permissions?: unknown;
    env?: Record<string, string>;
    concurrency?: { group?: string; 'cancel-in-progress'?: unknown };
    steps?: CatalogStep[];
  };
  const workflow = loadWorkflow('catalog.yml') as Workflow & { permissions?: Record<string, string> };
  const jobs = Object.values(workflow.jobs ?? {}) as CatalogJob[];
  const job = jobs[0] ?? {};
  const steps = job.steps ?? [];
  const PATHS = [
    'src/lib/themes/**',
    'sets/**',
    'schema/cairn-catalog-1.schema.json',
    'scripts/catalog/**',
    'scripts/theme/**',
    'definitions/**',
    '.github/workflows/catalog.yml'
  ];
  const ON_PULL_REQUEST = "github.event_name == 'pull_request'";
  const ENVIRONMENT = "${{ github.event_name == 'pull_request' && 'catalog-proving' || 'catalog' }}";
  const publishes = (step: CatalogStep): boolean => (step.run ?? '').includes('scripts/catalog/publish.mjs');
  const NO_OP = steps.find((step) => publishes(step) && (step.run ?? '').includes('catalog: nothing to publish'));

  it('runs on the catalog paths for a pull request and a push to main, and on dispatch', () => {
    const on = triggers(workflow);
    expect(on.pull_request).toEqual({ paths: PATHS });
    expect(on.push).toEqual({ branches: ['main'], paths: PATHS });
    expect(Object.keys(on).sort()).toEqual(['pull_request', 'push', 'workflow_dispatch']);
  });

  it('grants contents: read and nothing more', () => {
    expect(workflow.permissions).toEqual({ contents: 'read' });
    for (const each of jobs) expect(each.permissions).toBeUndefined();
  });

  it('runs one job, choosing catalog-proving for a pull request and catalog otherwise', () => {
    expect(jobs).toHaveLength(1);
    expect(job.environment).toBe(ENVIRONMENT);
  });

  it('skips a pull request from a fork or Dependabot, and a dispatch off main', () => {
    // Neither a fork nor Dependabot gets the environment's secrets, so its run could only fail.
    expect(job.if).toBe(
      "(github.event_name == 'pull_request' && github.event.pull_request.head.repo.full_name == github.repository && github.actor != 'dependabot[bot]') || (github.event_name != 'pull_request' && github.ref == 'refs/heads/main')"
    );
  });

  it('queues one run per environment and never cancels one in progress', () => {
    expect(job.concurrency?.group).toBe(`catalog-${ENVIRONMENT}`);
    expect(job.concurrency?.['cancel-in-progress']).toBe(false);
  });

  it('resets only on a pull request, then proves the second publish a no-op', () => {
    const resets = steps.filter((step) => (step.run ?? '').includes('--reset'));
    expect(resets).toHaveLength(1);
    expect(resets[0].run).toBe('node scripts/catalog/publish.mjs --reset');
    expect(resets[0].if).toBe(ON_PULL_REQUEST);
    expect(NO_OP?.if).toBe(ON_PULL_REQUEST);
    expect(steps.indexOf(NO_OP!)).toBeGreaterThan(steps.indexOf(resets[0]));
    const once = steps.filter((step) => publishes(step) && step.if !== ON_PULL_REQUEST);
    expect(once.map((step) => [step.run, step.if])).toEqual([
      ['node scripts/catalog/publish.mjs', "github.event_name != 'pull_request'"]
    ]);
  });

  it('runs the reference check against the environment origin after every publish, on every event', () => {
    const check = steps.find((step) => (step.run ?? '').includes('scripts/catalog/reference-check.mjs'));
    expect(check?.run).toBe('node scripts/catalog/reference-check.mjs --catalog "$CATALOG_ORIGIN/index.json"');
    expect(check?.if).toBeUndefined();
    const lastPublish = steps.reduce((last, step, at) => (publishes(step) ? at : last), -1);
    expect(steps.indexOf(check!)).toBeGreaterThan(lastPublish);
    expect(job.env?.CATALOG_ORIGIN).toBe('${{ vars.CATALOG_ORIGIN }}');
  });

  it('hands the secrets only to the steps that run the publish script', () => {
    const SECRETS = ['R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'CLOUDFLARE_API_TOKEN'];
    const VARS = ['CLOUDFLARE_ACCOUNT_ID', 'CATALOG_BUCKET', 'CATALOG_ORIGIN', 'DEMO_WORKER', 'DEMO_ORIGIN', 'RELEASE_CACHE_CONTROL'];
    expect(job.env).toEqual(Object.fromEntries(VARS.map((name) => [name, `\${{ vars.${name} }}`])));
    for (const step of steps) {
      const named = JSON.stringify(step).includes('secrets.');
      expect(named, step.name ?? step.run ?? step.uses).toBe(publishes(step));
      if (publishes(step)) {
        expect(step.env).toEqual(Object.fromEntries(SECRETS.map((name) => [name, `\${{ secrets.${name} }}`])));
      }
    }
  });

  it('installs both trees, builds the package, and installs Chromium before the first publish', () => {
    const commands = steps.map((step) => step.run ?? String(step.with?.command ?? ''));
    const first = steps.findIndex(publishes);
    const order = ['npm ci', 'npm ci --prefix examples/showcase', 'npm run package', 'npx playwright install --with-deps chromium'].map(
      (command) => commands.indexOf(command)
    );
    expect(order.every((at) => at >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(order.at(-1)).toBeLessThan(first);
  });

  it('pins every third-party action by a 40-hex commit sha and keeps no credential in the checkout', () => {
    const uses = steps.map((step) => step.uses ?? '').filter((u) => u !== '' && !u.startsWith('./'));
    expect(uses.length).toBeGreaterThan(0);
    for (const u of uses) expect(u).toMatch(/@[0-9a-f]{40}$/);
    const checkout = steps.find((step) => (step.uses ?? '').startsWith('actions/checkout'));
    expect(checkout?.with?.['persist-credentials']).toBe(false);
  });

  describe('the no-op proof under bash with a stub node', () => {
    function run(out: string, code = 0): number | null {
      const dir = mkdtempSync(resolve(tmpdir(), 'catalog-no-op-'));
      const stub = resolve(dir, 'node');
      writeFileSync(stub, ['#!/bin/bash', 'printf "%s\\n" "$STUB_OUT"', 'exit "$STUB_CODE"'].join('\n'));
      chmodSync(stub, 0o755);
      return spawnSync('bash', ['-e', '-o', 'pipefail', '-c', NO_OP?.run ?? 'exit 99'], {
        encoding: 'utf8',
        env: { PATH: `${dir}:${process.env.PATH}`, STUB_OUT: out, STUB_CODE: String(code) }
      }).status;
    }

    it('passes when the second run prints exactly the no-op line', () => {
      expect(run('catalog: nothing to publish')).toBe(0);
    });

    it('fails when the second run publishes something', () => {
      expect(run('catalog: wrote index.json with theme waymark@1.1.0')).not.toBe(0);
    });

    it('fails when the line is only part of another line', () => {
      expect(run('catalog: nothing to publish, but')).not.toBe(0);
    });

    it('fails when the second run exits nonzero', () => {
      expect(run('catalog: nothing to publish', 1)).not.toBe(0);
    });
  });
});

describe('catalog-check.yml reads the real catalog daily with no secret', () => {
  const name = 'catalog-check.yml';
  const source = (): string => readFileSync(resolve(WORKFLOW_DIR, name), 'utf8');

  it('runs on a schedule and on dispatch alone', () => {
    const on = triggers(loadWorkflow(name)) as { schedule?: { cron?: string }[] };
    expect(Object.keys(on).sort()).toEqual(['schedule', 'workflow_dispatch']);
    expect(on.schedule?.length).toBe(1);
  });

  it('names no secret and grants contents: read', () => {
    expect(source()).not.toContain('secrets.');
    expect((loadWorkflow(name) as Workflow & { permissions?: unknown }).permissions).toEqual({ contents: 'read' });
  });

  it('installs Chromium, then checks the reference page against the real address', () => {
    const steps = Object.values(loadWorkflow(name).jobs ?? {}).flatMap((job) => job.steps ?? []);
    const commands = steps.map((step) => step.run ?? String(step.with?.command ?? ''));
    const install = commands.indexOf('npx playwright install --with-deps chromium');
    const check = commands.indexOf('node scripts/catalog/reference-check.mjs --catalog https://catalog.cairn.pub/index.json');
    expect(install).toBeGreaterThanOrEqual(0);
    expect(check).toBeGreaterThan(install);
  });
});
