#!/usr/bin/env node
// cairn-cms: the docs skill guard, a project-scope PreToolUse hook on Edit and Write. It refuses an
// edit to a page under `docs/editors/` or `docs/admin/` until the context making the edit has loaded
// the `cairn-writing-docs` skill. For any other path it stays silent, so the permission system still
// decides. A deny is `hookSpecificOutput.permissionDecision: "deny"` with a reason Claude reads.
// Reference: https://code.claude.com/docs/en/hooks
//
// Why a hook: prompting for the skill failed in 14 of 25 docs-editing sessions (BACKLOG #613).
//
// Which context. Settings hooks fire inside subagents too, with `agent_id` set. The main loop's
// transcript is `transcript_path`. A subagent's is `<transcript_path without .jsonl>/subagents/
// agent-<agent_id>.jsonl`: Claude Code documents that location for SubagentStop's
// `agent_transcript_path`, and a probe on 2026-12-01 found PreToolUse's subagent files there too.
// So a skill the main loop loaded does not clear a subagent, and the reverse.
//
// What counts as a load. Claude Code records a loaded skill's body as a user record whose text
// opens `Base directory for this skill: <dir>`. The guard looks for one whose directory ends in
// `/cairn-writing-docs`, which covers the Skill tool and a typed slash command alike.
//
// The hook fails closed: an unreadable transcript or any exception denies with the cause, and
// settings.json sets `onFailure: "block"` for a crash before this code runs.
import { existsSync, readFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';

const SKILL = 'cairn-writing-docs';
const GUARDED = ['docs/editors/', 'docs/admin/'];
const LOAD_PREFIX = 'Base directory for this skill: ';

/** Prints a deny decision with the reason Claude reads. */
function deny(reason) {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason }
    })
  );
}

/** Returns the nearest directory at or above `dir` that holds a `.git` entry, or null. */
function repoRoot(dir) {
  let current = dir;
  for (;;) {
    if (existsSync(join(current, '.git'))) return current;
    const parent = dirname(current);
    if (parent === current) return null;
    current = parent;
  }
}

/** Returns the guarded folder `filePath` sits in and its repo root, or null when it is unguarded. */
function guardedFolder(filePath, cwd) {
  // resolve normalizes an absolute path too, so `docs//editors/` and `docs/./editors/` are caught.
  const absolute = resolve(cwd ?? process.cwd(), filePath);
  // Most edits are nowhere near the docs, so a plain substring test skips the walk to the repo root.
  const slashed = absolute.split(sep).join('/');
  if (!GUARDED.some((prefix) => slashed.includes(`/${prefix}`))) return null;
  const root = repoRoot(dirname(absolute));
  if (root === null) return null;
  const rel = relative(root, absolute).split(sep).join('/');
  const folder = GUARDED.find((prefix) => rel.startsWith(prefix));
  return folder === undefined ? null : { folder, root };
}

/** Returns the transcript of the context making the call: the subagent's when `agent_id` is set. */
function contextTranscript(input) {
  const main = input.transcript_path;
  if (typeof main !== 'string' || main === '') return null;
  if (!input.agent_id) return main;
  return join(main.replace(/\.jsonl$/, ''), 'subagents', `agent-${input.agent_id}.jsonl`);
}

/** Reports whether a user record in `transcript` (a JSONL buffer) carries the skill's loaded body. */
function skillLoaded(transcript) {
  // A transcript runs to megabytes, so the scan jumps from prefix to prefix in the buffer and
  // parses only the lines that hold one.
  for (let at = transcript.indexOf(LOAD_PREFIX); at !== -1; ) {
    const start = transcript.lastIndexOf(10, at) + 1;
    const newline = transcript.indexOf(10, at);
    const end = newline === -1 ? transcript.length : newline;
    at = transcript.indexOf(LOAD_PREFIX, end);
    let record;
    try {
      record = JSON.parse(transcript.toString('utf8', start, end));
    } catch {
      continue;
    }
    if (record.type !== 'user') continue;
    const texts = [record.message?.content ?? []].flat().map((c) => (typeof c === 'string' ? c : c?.text));
    for (const t of texts) {
      if (typeof t !== 'string' || !t.startsWith(LOAD_PREFIX)) continue;
      const dir = t.slice(LOAD_PREFIX.length).split('\n')[0].trim();
      if (basename(dir) === SKILL) return true;
    }
  }
  return false;
}

/** Decides one hook input; returns the deny reason, or null to stay silent. */
function decide(input) {
  if (input.tool_name !== 'Edit' && input.tool_name !== 'Write') return null;
  const filePath = input.tool_input?.file_path;
  if (typeof filePath !== 'string' || filePath === '') return null;
  const guarded = guardedFolder(filePath, input.cwd);
  if (guarded === null) return null;
  // A checkout with no such skill gives a session nothing to load, so the guard stands aside. The
  // docs evals' control arm runs that way on purpose.
  if (!existsSync(join(guarded.root, '.claude', 'skills', SKILL, 'SKILL.md'))) return null;
  const { folder } = guarded;
  const path = contextTranscript(input);
  const fix = `Load the \`${SKILL}\` skill with the Skill tool in this context, then make the edit again.`;
  let transcript;
  try {
    transcript = readFileSync(path ?? '');
  } catch {
    return `docs-skill-guard: cannot read this context's transcript (${path ?? 'no transcript_path'}) to confirm the \`${SKILL}\` skill is loaded, so the edit to ${folder} is refused. ${fix}`;
  }
  if (skillLoaded(transcript)) return null;
  const who = input.agent_id ? `This subagent (${input.agent_type ?? input.agent_id})` : 'This session';
  return `docs-skill-guard: ${who} has not loaded the \`${SKILL}\` skill, which every edit under ${folder} needs first (.claude/rules/docs.md). ${fix} A skill loaded by another context does not count.`;
}

try {
  const reason = decide(JSON.parse(readFileSync(0, 'utf8')));
  if (reason !== null) deny(reason);
} catch (error) {
  deny(`docs-skill-guard: the hook failed (${error instanceof Error ? error.message : String(error)}), so the edit is refused.`);
}
