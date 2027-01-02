// The scripted leg, twice. One whole run answers setup's own screens on a terminal in memory, against stand-ins for
// Cloudflare and GitHub. Every other test plays a saved pane sequence: a fake tmux serves one pane per look and
// notes which pane was showing when each key went in, and a fake clock stands in for every wait. No cleanroom,
// network, or credential is involved.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { stripVTControlCharacters } from 'node:util';
import { afterAll, beforeAll, describe, it, expect, vi } from 'vitest';
import { HOST, SCREENS, ZONE, chooseRow, commandFor, identify, runScripted, shotCommand } from '../../../scripts/gate/scripted.mjs';
import { makeWorld, SECRETS, stubPrograms, ZONE as USUAL_ZONE, type World } from './_fake-owner.js';
import { DARK, DOWN, ENTER, UP, type FakeTerminal } from './_fake-terminal.js';

const RUN_ID = '2611091430';
const RUN_DIR = `/var/tmp/cleanroom/${RUN_ID}/run`;
const SESSION = `cleanroom-${RUN_ID}-scripted`;
const OWNER = 'cairn-gate@probe.907.life';
const START = 'mkdir site && cd site && npm create cairn-site';
const PASTE_ON = '\x1b[200~';
const PASTE_OFF = '\x1b[201~';

/** The stage line under each title. */
const STAGES = '  ━━━━━━━━━━━━━━━━━━━ ━━━━━━━━━━━━────── ────────────────── ──────────────────';
const KEYS = '  ↑↓ choose   Enter continue   Esc back   Ctrl+C stop';
/** A screen as setup draws it, under the finished screens that stay above it. */
const draw = (title: string, ...body: string[]) =>
  ['', '  SET UP A NEW SITE', STAGES, '', '  Setup has four stages:', '', `  ${title.padEnd(66)}1 of 4 · Site`, STAGES, '', ...body].join('\n');
const review = (address: string, email: string, { marked = 'Site name', keys = 'Enter change' } = {}) =>
  draw(
    'REVIEW THE SETTINGS',
    ...['Site name      Cairn gate', 'AI crawlers    Block AI training', '', `Domain         ${ZONE}`, `Address        ${address}`, `Sign-in email  ${email}`.trimEnd(), 'Worker         cairn-gate', '', 'Create the site  Nothing is created before this.'].map(
      (row) => row && `  ${row.startsWith(marked) ? '>' : ' '} ${row}`,
    ),
    '',
    `  ↑↓ choose   ${keys}   Ctrl+C stop`,
  );

const PANES = {
  prompt: 'owner@cleanroom:~$',
  starting: `owner@cleanroom:~$ ${START}`,
  npx: 'Need to install the following packages:\ncreate-cairn-site@gate\nOk to proceed? (y)',
  welcome: ['', '  SET UP A NEW SITE', STAGES, '', '  Setup has four stages:', '', '  1. Site          Name the site and choose its look.', '', '  Enter continue   Ctrl+C stop'].join('\n'),
  name: draw('DESCRIBE THE SITE', '  Site name', '', '  >', '', '  Next: kind of site, theme, AI crawlers', '', '  Enter continue   Esc back   Ctrl+C stop'),
  kind: draw('DESCRIBE THE SITE', '  Site name        Cairn gate', '', '  Kind of site', '', '  This sets your starter pages and theme choices.', '', '  > Blog           Dated posts, newest first.', '', KEYS),
  theme: draw('DESCRIBE THE SITE', '  Site name        Cairn gate', '  Kind of site     Blog', '', '  Theme', '', '  > Waymark                           Cairn gate', '    Survey', '', KEYS),
  crawlers: draw('DESCRIBE THE SITE', '  Site name        Cairn gate', '  Kind of site     Blog', '  Theme            Waymark', '', '  AI crawlers', '', '  Choose whether AI companies can use your content to train their models.', '', '  > Block AI training', '    Allow AI training', '', KEYS),
  described: draw('DESCRIBE THE SITE', '  Site name        Cairn gate', '  Kind of site     Blog', '  Theme            Waymark', '  AI crawlers      Block AI training'),
  domain: draw('CHOOSE A DOMAIN', '  Domain', '', '  These domains are active in Marlow.', '', '  > alpha.example.org', `    ${ZONE}`, '    zeta.example.net', '', '  Next: address', '', KEYS),
  address: draw('CHOOSE A DOMAIN', `  Domain           ${ZONE}`, '', '  Address', '', '  Enter the domain itself or a name under it.', '', `  > ${ZONE}`, '', '  Enter continue   Esc back   Ctrl+C stop'),
  checking: draw('CHOOSE A DOMAIN', `  Domain           ${ZONE}`, `  Address          ${HOST}`, '', '  Checking the address.', '', '  Ctrl+C stop'),
  refused: draw('CHOOSE A DOMAIN', `  Domain           ${ZONE}`, '', '  Address', '', '  Enter the domain itself or a name under it.', '', `  > ${HOST}`, '', `  ${HOST} already has a DNS record.`, '', '  Enter continue   Esc back   Ctrl+C stop'),
  review: review(HOST, ''),
  email: review(HOST, '', { marked: 'Sign-in email', keys: 'Enter keep' }).replace('  ↑↓ choose   Enter keep   Ctrl+C stop', '  Enter keep   Esc cancel'),
  create: review(HOST, OWNER, { marked: 'Sign-in email' }),
  bareReview: review(ZONE, ''),
  progress: draw('SETTING UP YOUR SITE', '  ○ Create the database, storage bucket, and email', '  ○ Finish', '', '  Ctrl+C stop'),
  live: draw('YOUR SITE IS LIVE', '  Site name        Cairn gate', `  Address          https://${HOST}`),
  failed: draw("SETUP DIDN'T FINISH", '  What happened', '', '  The domain is not on this account.'),
  mystery: 'Something nobody planned\nwith no screen of its own',
  mysteryQuestion: draw('DESCRIBE THE SITE', '  Site name        Cairn gate', '', '  Comment policy', '', '  > Open', '    Closed', '', KEYS),
} as const;

type Send = { text: string; pane: string };

/** The height of the clean room's window. */
const WINDOW_ROWS = 24;

/**
 * A tmux that serves the sequence one pane per poll, then holds the last pane. The pane moves on
 * when the leg sleeps between polls, so a second read in the same poll (the check after a
 * screenshot) sees the same pane, as a real terminal would.
 */
function fakeTmux(panes: string[]) {
  let looked = 0;
  const sends: Send[] = [];
  const calls: string[][] = [];
  const run = async (args: string[]) => {
    calls.push(args);
    const verb = args[2];
    if (verb === 'has-session') return '';
    // tmux gives the window alone unless it is asked for the lines above it.
    if (verb === 'capture-pane') return args.slice(3).includes('-S') ? panes[looked]! : panes[looked]!.split('\n').slice(-WINDOW_ROWS).join('\n');
    if (verb === 'send-keys') {
      const lit = args.includes('-l');
      sends.push({ text: lit ? args[args.length - 1]! : `<${args[args.length - 1]}>`, pane: panes[looked]! });
      return '';
    }
    throw new Error(`unexpected tmux ${verb}`);
  };
  const tick = () => void (looked = Math.min(looked + 1, panes.length - 1));
  return { run, sends, calls, tick };
}

function fakeClock() {
  let t = 1_000_000;
  return { now: () => t, sleep: async (ms: number) => void (t += ms) };
}

function harness(panes: string[], extra: Record<string, unknown> = {}, env: Record<string, string> = {}) {
  const tmux = fakeTmux(panes);
  const clock = fakeClock();
  const events: Record<string, unknown>[] = [];
  const shells: { args: string[]; env: Record<string, string | undefined> }[] = [];
  const order: string[] = [];
  const deps = {
    tmux: (args: string[]) => {
      if (args[2] === 'send-keys' && !order.includes('first-key')) order.push('first-key');
      return tmux.run(args);
    },
    startShell: (args: string[], env: Record<string, string | undefined>) => {
      order.push('shell');
      shells.push({ args, env });
      return { exited: new Promise<number>(() => {}) };
    },
    startStandIn: () => {
      order.push('stand-in');
      return { kill() {}, exited: Promise.resolve(0) };
    },
    record: (event: Record<string, unknown>) => void events.push(event),
    now: clock.now,
    sleep: async (ms: number) => {
      tmux.tick();
      await clock.sleep(ms);
    },
    ...extra,
  };
  const run = () => runScripted({ runDir: RUN_DIR, env: { HOME: '/home/owner', ...env }, deps });
  return { run, tmux, events, shells, order };
}

/** The happy path: each screen shown more than once, as a real redraw loop shows it. */
const HAPPY: string[] = [
  PANES.prompt,
  PANES.starting,
  PANES.starting,
  PANES.npx,
  PANES.npx,
  PANES.welcome,
  PANES.welcome,
  PANES.name,
  PANES.name,
  PANES.kind,
  PANES.theme,
  PANES.crawlers,
  PANES.described,
  PANES.domain,
  PANES.domain,
  PANES.address,
  PANES.checking,
  PANES.review,
  PANES.email,
  PANES.create,
  PANES.progress,
  PANES.progress,
  PANES.live,
];

describe("scripted leg: a whole run on setup's own screens", () => {
  /** The bytes a terminal sends for the keys the leg names to tmux. */
  const BYTES: Record<string, string> = { Enter: ENTER, Down: DOWN, Up: UP, Home: '\x1b[H' };
  /** A drawing as tmux captures it: text alone, without the cursor that setup draws. */
  const toPane = (lines: readonly string[]) => stripVTControlCharacters(lines.join('\n')).replaceAll('▌', '');
  const bin = mkdtempSync(join(tmpdir(), 'cairn-scripted-'));
  let world: World;
  let fake: FakeTerminal | undefined;
  let outcome: PromiseSettledResult<{ steps: string[] }>;

  beforeAll(async () => {
    stubPrograms(bin);
    world = await makeWorld({ host: HOST, zone: ZONE });
    // Two accounts and no email are what bring up every question that a supplied token can lead to.
    const { id } = USUAL_ZONE.account;
    world.setAccount({ accounts: [{ id, name: 'Marlow' }, { id: id.replaceAll('f', 'e'), name: 'Harbor Club' }], email: undefined });
    let approve = async (): Promise<void> => undefined;
    let line = '';
    const readPane = () => (fake ? toPane(fake.lastLines()) : `$ ${line}`);
    const deps = {
      tmux: async (args: string[]) => {
        const sent = args.at(-1)!;
        if (args[2] === 'capture-pane') return readPane();
        if (args[2] !== 'send-keys') return '';
        if (fake) fake.input.write(args.includes('-l') ? sent : BYTES[sent]!);
        else if (args.includes('-l')) line += sent;
        else ({ fake } = world.start({ env: { ...DARK, CAIRN_CF_SETUP_TOKEN: SECRETS.suppliedToken } }));
        return '';
      },
      startShell: () => ({ exited: new Promise<number>(() => {}) }),
      startStandIn: () => {
        approve = world.approve();
        return { kill() {}, exited: Promise.resolve(0) };
      },
      record: () => {},
      sleep: () => new Promise<void>((resolve) => setTimeout(resolve, 20)),
      now: () => Date.now(),
    };
    const env = { HOME: bin, GATE_SITE_NAME: 'Tidewater', GATE_OWNER_EMAIL: 'marlow@example.com' };
    [outcome] = await Promise.allSettled([runScripted({ runDir: RUN_DIR, env, deps })]);
    await approve();
  }, 90_000);

  afterAll(async () => {
    await world.close();
    vi.unstubAllEnvs();
    rmSync(bin, { recursive: true, force: true });
  });

  it('each screen it answers is one the step table can show (Revert proof)', () => {
    const drawn = fake!.listDrawings().map(toPane);
    const shown = new Set(drawn.map((pane) => identify(pane)?.name));
    // The shell's prompt and npm's question come before setup.
    const answered = SCREENS.filter(({ name, answer }) => answer && name !== 'shell' && name !== 'npx').map(({ name }) => name);
    expect(answered.filter((name) => !shown.has(name))).toEqual([]);
  });

  it('it answers every screen from Welcome to the finished screen in order', () => {
    if (outcome.status === 'rejected') throw outcome.reason;
    // These show for a moment, so whether a look catches one is chance.
    const passing = ['waiting', 'progress-done'];
    expect(outcome.value.steps.filter((name) => !passing.includes(name))).toEqual([
      'shell', 'welcome', 'name', 'kind', 'theme', 'crawlers', 'account', 'domain', 'address', 'review', 'email', 'create', 'progress', 'done',
    ]);
    expect(toPane(fake!.lastLines())).toContain(`https://${HOST}`);
  });
});

describe('scripted leg: starting', () => {
  it('starts the stand-in and the shell with the tag, then types the command at a prompt', async () => {
    const h = harness(HAPPY);
    await h.run();
    expect(h.order.slice(0, 3)).toEqual(['stand-in', 'shell', 'first-key']);
    const shell = h.shells[0]!;
    expect(shell.args.slice(0, 6)).toEqual(['shell', RUN_ID, '--tmux', SESSION, '--socket', '/home/owner/.local/state/cleanroom/tmux-scripted.sock']);
    expect(shell.args).toContain('CF_WS_CAIRN_CLEANROOM_TOKEN:CAIRN_CF_SETUP_TOKEN');
    // The tag reaches the shell itself, since a local binary has no npm to export it.
    expect(shell.args.slice(shell.args.indexOf('--env'))).toEqual(['--env', 'npm_config_tag=gate']);
    expect(shell.env.npm_config_tag).toBe('gate');
    const socket = '/home/owner/.local/state/cleanroom/tmux-scripted.sock';
    expect(h.tmux.calls.every((c) => c[0] === '-S' && c[1] === socket)).toBe(true);
  });
});

describe('scripted leg: the target', () => {
  const typed = async (env: Record<string, string> = {}) => {
    const panes = HAPPY.map((pane) => (pane === PANES.starting ? `owner@cleanroom:~$ ${commandFor(env)}` : pane));
    const h = harness(panes, {}, env);
    await h.run();
    return h.tmux.sends.find((s) => s.pane === PANES.prompt)?.text;
  };

  it('types the launcher with no address flags, since the interactive command takes none', async () => {
    expect(await typed()).toMatch(/ && npm create cairn-site$/);
  });

  it('runs setup in an empty folder it makes, since the room keeps files in the one it opens (Revert proof)', async () => {
    expect(await typed()).toMatch(/^mkdir (\S+) && cd \1 && /);
    expect(await typed({ GATE_CAIRN_BIN: '/opt/cairn' })).toMatch(/^mkdir (\S+) && cd \1 && /);
  });

  it('runs the local build the same way when one is handed in', async () => {
    expect(await typed({ GATE_CAIRN_BIN: '/var/tmp/cleanroom/2611091430/cairn' })).toMatch(/ && \/var\/tmp\/cleanroom\/2611091430\/cairn new$/);
  });

  it('types the gate subdomain into the address field, in front of the domain it holds', async () => {
    const h = harness(HAPPY);
    await h.run();
    expect(h.tmux.sends.filter((s) => s.pane === PANES.address).map((s) => s.text)).toEqual(['<Home>', 'gate.', '<Enter>']);
    expect(HOST).toBe(`gate.${ZONE}`);
  });

  it('moves the domain selection to the zone before Enter, up or down', () => {
    expect(chooseRow(PANES.domain, ZONE, 'domain')).toEqual([{ key: 'Down' }, { key: 'Enter' }]);
    expect(chooseRow(PANES.domain, 'alpha.example.org', 'domain')).toEqual([{ key: 'Enter' }]);
    const last = PANES.domain.replace('> alpha', '  alpha').replace('    zeta', '  > zeta');
    expect(chooseRow(last, 'alpha.example.org', 'domain')).toEqual([{ key: 'Up' }, { key: 'Up' }, { key: 'Enter' }]);
    expect(() => chooseRow(PANES.domain, 'missing.example', 'domain')).toThrow(/offers no "missing.example" row/);
  });

  it('knows the screen while a long command wraps across lines', () => {
    const command = '/var/tmp/cleanroom/2611091430/a-long-folder/cairn new';
    expect(identify(`owner@cleanroom:~$ ${command.slice(0, 30)}\n${command.slice(30)}`, command)?.name).toBe('starting');
  });

  it('calls a screen it does not know unknown while the typed command is still above it', () => {
    expect(identify(`${PANES.starting}\n${PANES.mystery}`)).toBeNull();
  });
});

describe('scripted leg: the screenshot renders a capture of the pane', () => {
  // The headless terminal runs in another root: it has tmux 3.5a and no Homebrew, so it cannot attach to
  // the leg's tmux 3.8 server by any path (run 2611102257's screenshots read "server exited unexpectedly",
  // and 2611110006's read "/home/linuxbrew/.linuxbrew/bin/tmux: No such file or directory"). The leg
  // captures the pane with the tmux it drives, writes the escape sequences to a file, and the headless
  // terminal shows that file.
  it('shows the capture file with cat', () => {
    expect(shotCommand('/s/shots/domain.capture')).toBe("cat '/s/shots/domain.capture'");
  });

  // The headless terminal runs the command under bash -c, so a path with a space or a quote must not split it.
  it('quotes a capture path that holds a space or a quote', () => {
    expect(shotCommand("/s/my shots/it's.capture")).toBe("cat '/s/my shots/it'\\''s.capture'");
  });
});

describe('scripted leg: npm prints its banner above the chooser on the published path', () => {
  it('counts the domain Downs from the chooser, whatever sits above it', () => {
    // Run 2611102143 read npm's banner as the marked row and went past the end of the list.
    const banner = '> create-cairn-site\n> create-cairn-site';
    expect(chooseRow(`${banner}\n${PANES.domain}`, ZONE, 'domain')).toEqual([{ key: 'Down' }, { key: 'Enter' }]);
  });
});

describe('scripted leg: a failure is written to the log', () => {
  it('still throws the error that ended the leg when the log cannot be written', async () => {
    const record = async (event: Record<string, unknown>) => {
      if (event.action === 'failed') throw new Error('ENOSPC: no space left on device');
    };
    const h = harness([PANES.prompt, PANES.starting, PANES.welcome, PANES.failed], { record });
    await expect(h.run()).rejects.toThrow(/setup stopped at "failed"/);
  });

  it('records the screen and the first line of the reason before it throws', async () => {
    const h = harness([PANES.prompt, PANES.starting, PANES.welcome, PANES.failed]);
    await expect(h.run()).rejects.toThrow(/setup stopped/);
    expect(h.events.at(-1)).toMatchObject({ screen: 'failed', action: 'failed', reason: expect.stringContaining('setup stopped at "failed"') });
  });
});

describe('scripted leg: a key goes only to the screen still showing', () => {
  it('sends nothing to a screen that the domain screen replaces during the screenshot', async () => {
    // Run 2611101855: a screen showed for 0.4 seconds, the real-terminal screenshot took seconds, and
    // the Enter meant for it accepted the domain screen's first row, 907.life.
    const panes = HAPPY.filter((pane) => pane !== PANES.described);
    let fired = false;
    const box: { h?: ReturnType<typeof harness> } = {};
    const shot = async (screen: string) => {
      if (screen === 'crawlers' && !fired) {
        fired = true;
        box.h!.tmux.tick();
      }
    };
    box.h = harness(panes, { shot });
    await box.h.run();
    const sends = box.h.tmux.sends;
    expect(sends.filter((s) => s.pane === PANES.domain).map((s) => s.text)).toEqual(['<Down>', '<Enter>']);
    const firstAtDomain = sends.findIndex((s) => s.pane === PANES.domain);
    expect(sends.slice(0, firstAtDomain).some((s) => s.pane === PANES.crawlers)).toBe(false);
  });
});

describe('scripted leg: the bare domain is never confirmed', () => {
  const toAddress = HAPPY.slice(0, HAPPY.indexOf(PANES.address) + 1);

  it('presses no key at a Review that shows the bare domain, and fails', async () => {
    const h = harness([...toAddress, PANES.checking, PANES.bareReview]);
    await expect(h.run()).rejects.toThrow(/setup stopped at "wrong-address"/);
    expect(h.tmux.sends.some((s) => s.pane === PANES.bareReview)).toBe(false);
  });

  it('fails when setup refuses the address, whether or not it was seen checking it', async () => {
    const answer = ['<Home>', 'gate.', '<Enter>'];
    for (const [checking, reason] of [[[PANES.checking], /asked "address" again/], [[], /"address" screen did not take its answer/]] as const) {
      const h = harness([...toAddress, ...checking, PANES.refused]);
      await expect(h.run()).rejects.toThrow(reason);
      expect(h.tmux.sends.slice(-3).map((s) => s.text)).toEqual(answer);
      expect(h.tmux.sends.some((s) => s.pane === PANES.refused)).toBe(false);
    }
  });

  it('confirms only a summary whose address row shows the gate subdomain', () => {
    expect(identify(PANES.bareReview)?.name).toBe('wrong-address');
    expect(identify(review(`www.${HOST}`, OWNER))?.name).toBe('wrong-address');
    expect(identify(PANES.review)?.name).toBe('review');
    expect(identify(PANES.create)?.name).toBe('create');
  });
});

describe('scripted leg: shell environment', () => {
  it('passes only the allowlist and the tag, never an inherited secret', async () => {
    const h = harness(HAPPY, {}, { CLEANROOM_ROOT: '/var/tmp/cleanroom', CF_WS_CAIRN_CLEANROOM_TOKEN: 'secret', GITHUB_TEST_TOKEN: 'secret', PATH: '/bin' });
    await h.run();
    expect(h.shells[0]!.env).toEqual({ HOME: '/home/owner', PATH: '/bin', CLEANROOM_ROOT: '/var/tmp/cleanroom', npm_config_tag: 'gate' });
  });
});

describe('scripted leg: answers', () => {
  it('types each answer at its screen, once, and never before', async () => {
    const h = harness(HAPPY);
    await h.run();
    expect(h.tmux.sends).toEqual([
      { text: START, pane: PANES.prompt },
      { text: '<Enter>', pane: PANES.prompt },
      { text: 'y', pane: PANES.npx },
      { text: '<Enter>', pane: PANES.npx },
      { text: '<Enter>', pane: PANES.welcome },
      { text: `Cairn gate ${RUN_ID}`, pane: PANES.name },
      { text: '<Enter>', pane: PANES.name },
      { text: '<Enter>', pane: PANES.kind },
      { text: '<Enter>', pane: PANES.theme },
      { text: '<Enter>', pane: PANES.crawlers },
      { text: '<Down>', pane: PANES.domain },
      { text: '<Enter>', pane: PANES.domain },
      { text: '<Home>', pane: PANES.address },
      { text: 'gate.', pane: PANES.address },
      { text: '<Enter>', pane: PANES.address },
      ...Array.from({ length: 6 }, () => ({ text: '<Down>', pane: PANES.review })),
      { text: '<Enter>', pane: PANES.review },
      { text: `${PASTE_ON}${OWNER}${PASTE_OFF}`, pane: PANES.email },
      { text: '<Enter>', pane: PANES.email },
      { text: '<Down>', pane: PANES.create },
      { text: '<Down>', pane: PANES.create },
      { text: '<Enter>', pane: PANES.create },
    ]);
  });

  it('waits on a screen that needs no answer and ends on the done screen', async () => {
    const h = harness(HAPPY);
    const result = await h.run();
    expect(result.ok).toBe(true);
    expect(h.events.map((e) => e.screen)).toEqual([
      'shell', 'starting', 'npx', 'welcome', 'name', 'kind', 'theme', 'crawlers', 'waiting', 'domain', 'address', 'waiting', 'review', 'email', 'create', 'progress', 'done',
    ]);
  });

  it('ends on a finished screen whose title has scrolled out of the window', async () => {
    const tall = [PANES.live, ...Array.from({ length: WINDOW_ROWS }, (_, i) => `  • Part ${i} needs attention.`), '', PANES.prompt].join('\n');
    const h = harness([...HAPPY.slice(0, -1), tall]);
    expect((await h.run()).ok).toBe(true);
    // The grader looks for these words in the log.
    expect(JSON.stringify(h.events.at(-1))).toContain('"screen":"done"');
  });

  it('wraps only the email in bracketed-paste codes', async () => {
    const h = harness(HAPPY);
    await h.run();
    const pasted = h.tmux.sends.filter((s) => s.text.includes(PASTE_ON));
    expect(pasted).toHaveLength(1);
    expect(pasted[0]!.text).toBe(`${PASTE_ON}${OWNER}${PASTE_OFF}`);
    expect(h.tmux.sends.filter((s) => s.text.includes('\x1b'))).toHaveLength(1);
  });

  it('reads the owner and site name from the environment when set', async () => {
    const h = harness(HAPPY, {}, { GATE_OWNER_EMAIL: 'other@probe.example', GATE_SITE_NAME: 'Named Site' });
    await h.run();
    expect(h.tmux.sends.some((s) => s.text === `${PASTE_ON}other@probe.example${PASTE_OFF}`)).toBe(true);
    expect(h.tmux.sends.some((s) => s.text === 'Named Site')).toBe(true);
  });
});

describe('scripted leg: failures', () => {
  it('fails when the command ends at once and the prompt shows again, though the screen before it was the shell', async () => {
    const ended = `owner@cleanroom:~$ ${START}\ncairn: --plan is required with --zone.\nowner@cleanroom:~$`;
    const h = harness([PANES.prompt, PANES.prompt, ended]);
    await expect(h.run()).rejects.toThrow(/back at the shell prompt.*cairn: --plan is required/s);
  });

  it('fails on a screen it does not know, naming it, and types nothing at it', async () => {
    const h = harness([PANES.prompt, PANES.starting, PANES.welcome, PANES.mystery]);
    await expect(h.run()).rejects.toThrow(/unknown screen "Something nobody planned"/);
    expect(h.tmux.sends.some((s) => s.pane === PANES.mystery)).toBe(false);
  });

  it('a screen it does not know stops the run with that screen in the report', async () => {
    const h = harness([PANES.prompt, PANES.starting, PANES.welcome, PANES.name, PANES.mysteryQuestion]);
    await expect(h.run()).rejects.toThrow(/unknown screen "DESCRIBE THE SITE: Comment policy" after step "name"/);
    expect(h.events.at(-1)).toMatchObject({ screen: 'name', action: 'failed', reason: expect.stringContaining('DESCRIBE THE SITE: Comment policy') });
    expect(h.tmux.sends.some((s) => s.pane === PANES.mysteryQuestion)).toBe(false);
  });

  it('stops on a screen it does not know though part of it moves', async () => {
    const signIn = (mark: string) => draw('SIGN IN TO CLOUDFLARE', `  ${mark} Asking Cloudflare for a code.`, '', '  Ctrl+C stop');
    const h = harness([PANES.prompt, PANES.starting, ...Array.from({ length: 60 }, (_, i) => signIn(i % 2 ? '◐' : '◓'))]);
    const error = await h.run().catch((e) => e);
    expect(error.message).toMatch(/unknown screen "SIGN IN TO CLOUDFLARE/);
  });

  it('does not call a screen unknown while it is still drawing', async () => {
    const h = harness([PANES.prompt, PANES.starting, PANES.mystery, PANES.welcome, PANES.live]);
    await expect(h.run()).resolves.toMatchObject({ ok: true });
  });

  it('fails on a setup stop screen, naming it', async () => {
    const h = harness([PANES.prompt, PANES.starting, PANES.welcome, PANES.failed]);
    await expect(h.run()).rejects.toThrow(/setup stopped at "failed".*SETUP DIDN'T FINISH/s);
  });

  it('fails when the command ends back at the shell prompt', async () => {
    const h = harness([PANES.prompt, PANES.starting, PANES.welcome, PANES.prompt]);
    await expect(h.run()).rejects.toThrow(/back at the shell prompt.*"welcome"/s);
  });

  it('fails past 20 minutes of the fake clock, naming the step reached', async () => {
    const h = harness([PANES.prompt, PANES.starting, PANES.welcome, PANES.progress]);
    const error = await h.run().catch((e) => e);
    expect(error).toBeInstanceOf(Error);
    expect(error.message).toMatch(/20 minutes/);
    expect(error.message).toMatch(/"progress"/);
    expect(error.step).toBe('progress');
  });

  it('names the shell when no prompt ever shows', async () => {
    const h = harness(['']);
    const error = await h.run().catch((e) => e);
    expect(error.message).toMatch(/20 minutes/);
    expect(error.step).toBe('start');
  });

  it('fails when the shell tool exits before the session is up', async () => {
    const h = harness([''], { startShell: () => ({ exited: Promise.resolve(3) }) });
    await expect(h.run()).rejects.toThrow(/cleanroom shell exited 3/);
  });

  it('stops the stand-in on the way out, success or failure', async () => {
    const killed: string[] = [];
    const startStandIn = () => ({ kill: () => void killed.push('stand-in'), exited: Promise.resolve(0) });
    await harness(HAPPY, { startStandIn }).run();
    await harness([PANES.prompt, PANES.failed], { startStandIn }).run().catch(() => {});
    expect(killed).toEqual(['stand-in', 'stand-in']);
  });

  it('waits for the stand-in to sign in after the done screen, and stops it only then (Revert proof)', async () => {
    const order: string[] = [];
    let signedIn = (_code: number) => {};
    const exited = new Promise<number>((resolve) => (signedIn = resolve));
    const startStandIn = () => ({ kill: () => void order.push('killed'), exited });
    let looks = 0;
    const record = (event: Record<string, unknown>) => void (event.screen === 'done' && order.push('done'));
    const h = harness(HAPPY, { startStandIn, record });
    const sleep = async () => {
      // The link takes a few looks to open once setup's last screen shows.
      if (order.includes('done') && ++looks === 3) {
        order.push('signed in');
        signedIn(0);
      }
      h.tmux.tick();
    };
    await harness(HAPPY, { startStandIn, record, sleep, tmux: h.tmux.run }).run();
    expect(order).toEqual(['done', 'signed in', 'killed']);
  });

  it('fails when the stand-in fails or never ends, naming the sign-in (Revert proof)', async () => {
    const failed = harness(HAPPY, { startStandIn: () => ({ kill() {}, exited: Promise.resolve(1) }) });
    await expect(failed.run()).rejects.toThrow('the stand-in failed to sign in');
    expect(failed.events.at(-1)).toMatchObject({ screen: 'done', action: 'failed' });
    const silent = harness(HAPPY, { startStandIn: () => ({ kill() {}, exited: new Promise<number>(() => {}) }) });
    await expect(silent.run()).rejects.toThrow('the stand-in had not signed in at 20 minutes');
  });
});

describe('scripted leg: screens', () => {
  it('goes by the last screen in the pane, and by its open question', () => {
    expect(identify(PANES.kind)?.name).toBe('kind');
    expect(identify(PANES.described)?.name).toBe('waiting');
    expect(identify(PANES.mystery)).toBeNull();
    expect(identify(`${PANES.create}\n${PANES.progress}`)?.name).toBe('progress');
  });
});
