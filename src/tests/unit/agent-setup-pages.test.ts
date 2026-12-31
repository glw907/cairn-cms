// cairn-cms: the agent page and the plugin's setup skill name only what `cairn new` takes and prints. The recorded
// help stands for the command, since `cli-dist-spawn.test.ts` holds the two equal, and the event schema stands for its output.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string): string => readFileSync(path, 'utf8');
const unique = (text: string, pattern: RegExp): string[] => [...new Set(Array.from(text.matchAll(pattern), (match) => match[1]))].sort();

const help = read('src/tests/fixtures/cli-help/new.txt');
const schema = JSON.parse(read('schema/cairn-setup-event.schema.json')) as { properties: Record<'kind' | 'waiting', { enum: string[] }> };

const FLAG = /(?<![\w-])(--[a-z][a-z-]*)/g;
const WAIT = /`(approve-[a-z-]+)`/g;
const KIND = /`(step_[a-z]+|waiting|resumed|planned|summary)`/g;
const VARIABLE = /\b(CAIRN_[A-Z_]+)\b/g;

const flags = unique(help, FLAG);
const variables = unique(help, VARIABLE);
const kinds = [...schema.properties.kind.enum].sort();
const waits = [...schema.properties.waiting.enum].sort();
const exitCodes = unique(help.slice(help.indexOf('Exit codes:')), /^ {2}(\d+) /gm);

describe('the agent setup page', () => {
  const page = read('docs/admin/set-up-with-an-agent.md');

  it('names each option, variable, event, wait, and exit code, and no other', () => {
    expect(flags).toContain('--apply');
    expect(exitCodes).toContain('130');
    expect(unique(page, FLAG)).toEqual(flags);
    expect(unique(page, VARIABLE)).toEqual(variables);
    expect(unique(page, KIND)).toEqual(kinds);
    expect(unique(page, WAIT)).toEqual(waits);
    expect(unique(page, /^\| (\d+) \|/gm)).toEqual(exitCodes);
  });
});

describe("the plugin's setup skill", () => {
  const skill = read('plugins/cairn/skills/cairn-setting-up-a-site/SKILL.md');

  it('names each event and wait, and no option that the command lacks', () => {
    expect(unique(skill, FLAG).filter((flag) => !flags.includes(flag))).toEqual([]);
    expect(unique(skill, VARIABLE)).toEqual(variables);
    expect(unique(skill, KIND)).toEqual(kinds);
    expect(unique(skill, WAIT)).toEqual(waits);
  });
});
