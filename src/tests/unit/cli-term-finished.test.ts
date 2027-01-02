// The finished screen: what it says about a site that is live.
import { describe, expect, it } from 'vitest';
import { showFinished, type FinishedOptions } from '../../lib/cli/term/index.js';
import { AMBER, CTRL_C, DARK, expectGivenBack, fakeTerminal, open, readPlainLines, readSentences, VIOLET } from './_fake-terminal.js';

const RUN = 'https://github.com/example/field-notes/actions/runs/81';
const SITE: FinishedOptions = {
  siteName: 'Field Notes',
  address: 'https://www.example.com',
  signInLink: 'https://www.example.com/admin/auth/confirm?token=k3f9',
  left: ['**Deploy token** cairn-field-notes. It is stored in GitHub.', '**GitHub App** field-notes-cairn, installed on example/field-notes.'],
  attention: [],
};

async function show(options: Partial<FinishedOptions> = {}, size: Parameters<typeof fakeTerminal>[0] = {}) {
  const fake = fakeTerminal({ env: DARK, ...size });
  const result = await showFinished(await open(fake), { ...SITE, ...options });
  return { fake, result, lines: readPlainLines(fake) };
}

describe('the finished screen', () => {
  it('shows the address, the sign-in link, and what setup left in place', async () => {
    const { fake, result, lines } = await show({ elapsed: 456_000 });
    expect(result).toEqual({ kind: 'finished', answer: undefined });
    expectGivenBack(fake);
    expect(lines.find((line) => line !== '')).toMatch(/^ {2}YOUR SITE IS LIVE .* 4 of 4 · Build · 7:36$/);
    expect(lines).toContain('  Address          https://www.example.com');
    // Each address is a link a click opens.
    for (const address of [SITE.address, SITE.signInLink]) {
      expect(fake.lastLines().some((line) => line.includes(`;${address}\x1b\\`)), address).toBe(true);
    }
    expect(lines).toContain(`  ${SITE.signInLink}`);
    expect(readSentences(fake)).toContain('Setup opened this link in your browser. Select Confirm sign-in there. The link works once, for 10 minutes.');
    const heading = lines.indexOf('  What Setup Left in Place');
    expect(lines.slice(heading + 1)).toEqual(['', ...SITE.left.map((line) => `  • ${line.replaceAll('*', '')}`)]);
    expect(fake.lastLines()[heading + 2]).toBe(`  ${VIOLET}•\x1b[39m \x1b[1mDeploy token\x1b[22m cairn-field-notes. It is stored in GitHub.`);
    expect(lines.join()).not.toMatch(/Enter|Ctrl/);
  });

  it('says where to get a link when an earlier run opened it', async () => {
    const { fake } = await show({ signInLink: undefined });
    expect(readSentences(fake)).toContain('To get a new one, go to https://www.example.com/admin/login');
    expect(readSentences(fake)).not.toContain('works once');
  });

  it('shows Needs attention only when something needs it', async () => {
    expect((await show()).lines.join()).not.toContain('Needs Attention');
    const attention = [`GitHub's first deploy is still running. See ${RUN}.`, 'Run `npx cf auth delete cairn-setup`.'];
    const { fake, lines } = await show({ attention });
    const heading = lines.indexOf('  Needs Attention');
    expect(lines.slice(heading + 1)).toEqual([
      '',
      "▌ GitHub's first deploy is still running. See",
      `▌ ${RUN}`,
      '▌ ',
      '▌ Run npx cf auth delete cairn-setup.',
    ]);
    for (const line of fake.lastLines().slice(heading + 2)) expect(line.startsWith(`${AMBER}▌`)).toBe(true);
    // A name between double asterisks is bold here too.
    const named = await show({ attention: ['**GitHub App** cairn-harbor has no key.'] });
    expect(named.lines).toContain('▌ GitHub App cairn-harbor has no key.');
    expect(named.fake.lastLines().join()).toContain('\x1b[1mGitHub App\x1b[22m');
    // What needs the person comes last, and hides nothing else.
    expect(lines.indexOf('  What Setup Left in Place')).toBeGreaterThan(lines.indexOf(`  ${SITE.signInLink}`));
    expect(lines.indexOf('  What Setup Left in Place')).toBeLessThan(heading);
  });

  it('prints every line, even past the window', async () => {
    const list = (name: string) => Array.from({ length: 30 }, (_, index) => `${name} ${index} is here.`);
    const [left, attention] = [list('Thing'), list('Problem')];
    for (const size of [{}, { columns: 40, rows: 10 }]) {
      const { fake, lines } = await show({ left, attention }, size);
      for (const line of [...left, ...attention]) expect(lines.some((shown) => shown.endsWith(` ${line}`)), line).toBe(true);
      // A page taller than the window can't be redrawn in place, so it's drawn once.
      expect(fake.writes.filter((text) => text.includes('YOUR SITE IS LIVE'))).toHaveLength(1);
    }
  });

  it('Ctrl+C typed before the page is drawn loses no line of it', async () => {
    const fake = fakeTerminal({ env: DARK });
    const terminal = await open(fake);
    fake.input.write(CTRL_C);
    await showFinished(terminal, SITE);
    expect(readPlainLines(fake)).toContain(`  ${SITE.signInLink}`);
  });
});
