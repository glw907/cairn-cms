import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const REPO = resolve(__dirname, '../../../');
const HOOK = resolve(REPO, '.claude/hooks/docs-skill-guard.mjs');

let root: string;
let site: string;
let sessions: string;

const load = (skill: string) =>
  JSON.stringify({
    type: 'user',
    isMeta: true,
    message: { role: 'user', content: [{ type: 'text', text: `Base directory for this skill: /x/.claude/skills/${skill}\n\n# Body` }] }
  });
const toolUse = (skill: string) =>
  JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Skill', input: { skill } }] } });

/** Writes a transcript of `lines` and returns its path; a subagent's lands where Claude Code keeps it. */
function transcript(name: string, lines: string[], agentId?: string): string {
  const main = join(sessions, `${name}.jsonl`);
  writeFileSync(main, '');
  if (agentId === undefined) {
    writeFileSync(main, lines.join('\n') + '\n');
  } else {
    mkdirSync(join(sessions, name, 'subagents'), { recursive: true });
    writeFileSync(join(sessions, name, 'subagents', `agent-${agentId}.jsonl`), lines.join('\n') + '\n');
  }
  return main;
}

type Decision = { permissionDecision?: string; permissionDecisionReason?: string } | null;

function run(input: Record<string, unknown>): Decision {
  const r = spawnSync('node', [HOOK], { input: JSON.stringify(input), encoding: 'utf8' });
  expect(r.status).toBe(0);
  if (r.stdout.trim() === '') return null;
  const out = JSON.parse(r.stdout);
  expect(out.hookSpecificOutput.hookEventName).toBe('PreToolUse');
  return out.hookSpecificOutput;
}

const edit = (file: string, transcriptPath: string, extra: Record<string, unknown> = {}) =>
  run({ hook_event_name: 'PreToolUse', tool_name: 'Edit', tool_input: { file_path: join(site, file) }, transcript_path: transcriptPath, cwd: site, ...extra });

const denied = (d: Decision) => d?.permissionDecision === 'deny';

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), 'docs-guard-'));
  site = join(root, 'repo');
  mkdirSync(join(site, '.git'), { recursive: true });
  mkdirSync(join(site, '.claude/skills/cairn-writing-docs'), { recursive: true });
  writeFileSync(join(site, '.claude/skills/cairn-writing-docs/SKILL.md'), '# skill\n');
  sessions = join(root, 'sessions');
  mkdirSync(sessions);
});

afterAll(() => rmSync(root, { recursive: true, force: true }));

describe('docs-skill-guard', () => {
  it('denies an edit under docs/editors/ or docs/admin/ before the skill loads', () => {
    const t = transcript('none', [load('writing-voice'), toolUse('cairn-writing-docs')]);
    expect(denied(edit('docs/editors/publish.md', t))).toBe(true);
    expect(denied(edit('docs/admin/setup.md', t))).toBe(true);
    expect(edit('docs/admin/setup.md', t)?.permissionDecisionReason).toContain('Load the `cairn-writing-docs` skill');
  });

  it('gives no decision once the skill body is in the transcript', () => {
    const t = transcript('loaded', [load('cairn-writing-docs')]);
    expect(edit('docs/editors/publish.md', t)).toBeNull();
    expect(run({ tool_name: 'Write', tool_input: { file_path: join(site, 'docs/admin/new.md') }, transcript_path: t, cwd: site })).toBeNull();
  });

  it('denies a relative or unnormalized path and a checkout whose .git is a file', () => {
    const t = transcript('paths', []);
    const at = (file_path: string, cwd = site) => run({ tool_name: 'Edit', tool_input: { file_path }, transcript_path: t, cwd });
    expect(denied(at('docs/editors/a.md'))).toBe(true);
    expect(denied(at(`${site}/docs//editors/a.md`))).toBe(true);
    expect(denied(at(`${site}/docs/./admin/a.md`))).toBe(true);
    const tree = join(root, 'worktree');
    mkdirSync(join(tree, '.claude/skills/cairn-writing-docs'), { recursive: true });
    writeFileSync(join(tree, '.git'), 'gitdir: /elsewhere\n');
    writeFileSync(join(tree, '.claude/skills/cairn-writing-docs/SKILL.md'), '# skill\n');
    expect(denied(at(join(tree, 'docs/admin/a.md'), tree))).toBe(true);
  });

  it('stays silent off the guarded folders and on other tools', () => {
    const t = transcript('quiet', []);
    expect(edit('docs/internal/plan.md', t)).toBeNull();
    expect(edit('src/lib/docs/admin/x.ts', t)).toBeNull();
    expect(edit('docs/why-cairn.md', t)).toBeNull();
    expect(run({ tool_name: 'Read', tool_input: { file_path: join(site, 'docs/admin/a.md') }, transcript_path: t })).toBeNull();
  });

  it('reads a subagent its own transcript, so the main loop load does not clear it', () => {
    const t = transcript('parent', [load('cairn-writing-docs')]);
    transcript('parent', [load('writing-voice')], 'a1');
    expect(denied(edit('docs/admin/setup.md', t, { agent_id: 'a1', agent_type: 'general-purpose' }))).toBe(true);
    transcript('parent', [load('cairn-writing-docs')], 'a2');
    expect(edit('docs/admin/setup.md', t, { agent_id: 'a2' })).toBeNull();
  });

  it('stands aside in a checkout that has no cairn-writing-docs skill to load', () => {
    const bare = join(root, 'bare');
    mkdirSync(join(bare, '.git'), { recursive: true });
    const t = transcript('bare', []);
    expect(run({ tool_name: 'Edit', tool_input: { file_path: join(bare, 'docs/admin/setup.md') }, transcript_path: t, cwd: bare })).toBeNull();
  });

  it('fails closed on a missing transcript or unreadable input', () => {
    expect(denied(edit('docs/admin/setup.md', join(sessions, 'absent.jsonl')))).toBe(true);
    const r = spawnSync('node', [HOOK], { input: 'not json', encoding: 'utf8' });
    expect(JSON.parse(r.stdout).hookSpecificOutput.permissionDecision).toBe('deny');
  });
});

describe('.claude/settings.json', () => {
  it('registers the guard as a fail-closed PreToolUse hook on Edit and Write', () => {
    const settings = JSON.parse(readFileSync(resolve(REPO, '.claude/settings.json'), 'utf8'));
    const entries = settings.hooks.PreToolUse.filter((e: { matcher: string }) => e.matcher === 'Edit|Write');
    expect(entries).toHaveLength(1);
    expect(entries[0].hooks[0].command).toContain('.claude/hooks/docs-skill-guard.mjs');
    expect(entries[0].hooks[0].onFailure).toBe('block');
  });
});
