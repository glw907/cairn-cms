// The scripted human leg: a script plays the owner in the interactive `cairn new`, so a release is
// proved on the path a person meets. It starts a clean-room shell in tmux, makes an empty folder, types
// `npm create cairn-site` there (or runs a local `cairn` build) for a subdomain,
// answers each screen the setup tool paints, and starts the stand-in for the browser
// half. It ends when the stand-in has signed in. It types an answer only when the pane shows that answer's screen, fails on a screen it
// does not know, and fails at 20 minutes naming the step it reached. Run it through run-gate.sh;
// it never reads a secret store, only the environment it is handed.
import { spawn, execFile } from 'node:child_process';
import { appendFile, mkdir, open, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const execFileAsync = promisify(execFile);

/** The launcher the owner types. */
export const COMMAND = 'npm create cairn-site';
/**
 * The address the leg sets up: a subdomain, never the bare domain. A record on the bare address or
 * `www` is a standing stop for Geoff, and the zone's apex holds the mail records. The interactive
 * command takes no address flags (those belong to `--plan`), so the leg picks the zone at the domain
 * question and types the subdomain at the address question, the way a person does.
 */
export const HOST = 'gate.carin-test.org';
export const ZONE = 'carin-test.org';
/** The folder the owner makes for the site. The clean room's work folder holds files of its own, and setup wants an empty one. */
const SITE_FOLDER = 'site';
/**
 * The line the owner types: it makes the empty folder and runs setup there. A local build (`GATE_CAIRN_BIN`, set by `run-gate.sh scripted
 * --cairn-bin`) replaces the registry launcher with that `cairn` binary, so a fix is proved on the
 * branch before it publishes.
 * @param {Record<string, string | undefined>} env `GATE_CAIRN_BIN`
 * @returns {string}
 */
export function commandFor(env) {
  return `mkdir ${SITE_FOLDER} && cd ${SITE_FOLDER} && ${env.GATE_CAIRN_BIN ? `${env.GATE_CAIRN_BIN} new` : COMMAND}`;
}

/**
 * The stage line, which setup draws right under each screen's title and nowhere else: four segments, in
 * box-drawing marks or in ASCII.
 */
const STAGE_LINE = /^ {2}[━─=-]+(?: [━─=-]+){3}$/;

/**
 * Finds setup's own screen in a pane. The last title is the one that counts, since setup leaves each finished
 * screen above the next.
 * @param {string} pane the captured pane text
 * @returns {{ title: string, body: string[] } | null} the title without the stage's place, and the lines under
 *  the stage line, or null when the pane shows no screen of setup's
 */
function readScreen(pane) {
  const lines = pane.split('\n').map((l) => l.trimEnd());
  const under = lines.map((l) => STAGE_LINE.test(l)).lastIndexOf(true);
  if (under < 1) return null;
  const title = /** @type {string} */ (lines[under - 1]).trim().replace(/ {2,}\d of \d .*$/, '');
  return { title, body: lines.slice(under + 1) };
}

/**
 * Reads the open question of a screen: a label alone between two blank lines. An answered question has its
 * answer beside the label, and a choice stands further in.
 * @param {string[]} body the lines under the stage line
 */
function readQuestion(body) {
  const at = body.findIndex((l, i) => /^ {2}\S/.test(l) && !/\S {2,}\S/.test(l) && !body[i - 1] && !body[i + 1]);
  return body[at]?.trim();
}

/**
 * Reads the rows of a screen's list: the choices of a question, or Review's settings.
 * @param {string[]} body the lines under the stage line
 * @returns {{ isMarked: boolean, label: string, value: string }[]} each row, with what stands beside its label
 */
function readRows(body) {
  return body
    .filter((l) => /^ {2}[> ] \S/.test(l))
    .map((l) => {
      const [label, ...rest] = l.slice(4).split(/ {2,}/);
      return { isMarked: l.startsWith('  >'), label, value: rest.join(' ') };
    });
}

/**
 * The keys that move a list's pointer to the choice `target`, then Enter. Some of Review's rows don't take the
 * pointer, so the count can be high for its last row, where the pointer stays.
 * @param {string} pane the captured pane text
 * @param {string} target the choice's label
 * @param {string} step the screen's name, for the failure
 * @returns {Op[]}
 * @throws {ScriptedError} when the list has no such choice, or no marked row
 */
export function chooseRow(pane, target, step) {
  const rows = readRows(readScreen(pane)?.body ?? []);
  const marked = rows.findIndex((row) => row.isMarked);
  const wanted = rows.findIndex((row) => row.label === target);
  if (marked === -1 || wanted === -1) {
    throw new ScriptedError(`the ${step} screen offers no "${target}" row to choose:\n${pane.trim()}`, step);
  }
  return [...press(wanted > marked ? 'Down' : 'Up', Math.abs(wanted - marked)), ...enter];
}

/**
 * One key, several times.
 * @param {string} key
 * @param {number} times
 * @returns {Op[]}
 */
function press(key, times) {
  return Array.from({ length: times }, () => ({ key }));
}

/** How long the whole leg may take. */
export const LIMIT_MS = 20 * 60 * 1000;
/** The gap between looks at the pane. */
const POLL_MS = 500;
/** How long a screen may stay after it was answered before the leg calls it stuck. */
export const ANSWER_MS = 60_000;
/** How long an unrecognised pane may stay unchanged before it is called an unknown screen. */
const UNKNOWN_MS = 15_000;
/** How many lines above the window are read with it. */
const SCROLLBACK = 100;
const PASTE_ON = '\x1b[200~';
const PASTE_OFF = '\x1b[201~';
const DEFAULT_OWNER = 'cairn-gate@probe.907.life';

/**
 * @typedef {{ type: string } | { key: string } | { paste: string }} Op
 * @typedef {object} Screen
 * @property {string} name the screen's name, written to `scripted.jsonl` and named in a failure
 * @property {(pane: string, last: string, command: string) => boolean} test whether the pane shows this screen
 * @property {((answers: { name: string, email: string, command: string }, pane: string) => Op[]) | null} answer the keys it takes, or null
 *  when the screen only waits on the tool
 * @property {'fail' | 'done'} [end] a screen that ends the leg
 */

const enter = [{ key: 'Enter' }];

/**
 * A screen of setup's own, known by its title and by what else it shows.
 * @param {string} name
 * @param {string} title the title, in capitals as setup draws it
 * @param {Screen['answer']} answer
 * @param {(body: string[]) => boolean} [test] what the lines under the title must show
 * @returns {Screen}
 */
function setupScreen(name, title, answer, test = () => true) {
  return {
    name,
    answer,
    test: (pane) => {
      const screen = readScreen(pane);
      return screen?.title === title && test(screen.body);
    },
  };
}

/**
 * A question of setup's own, known by its screen's title and its label while it waits for an answer.
 * @param {string} name
 * @param {string} title
 * @param {string} label
 * @param {NonNullable<Screen['answer']>} answer
 */
function question(name, title, label, answer) {
  return setupScreen(name, title, answer, (body) => takesEnter(body) && readQuestion(body) === label);
}

/**
 * Whether the screen's line of keys, its last line with text, offers a key. Enter is on that line only while
 * setup waits for a person.
 * @param {string[]} body
 * @param {string} key the key and what it does
 */
const hasKey = (body, key) => (body.filter((l) => l !== '').at(-1) ?? '').includes(key);
const takesEnter = (/** @type {string[]} */ body) => hasKey(body, 'Enter ');
/** Whether Review shows its list of settings, with none of them open. */
const isReviewList = (/** @type {string[]} */ body) => hasKey(body, 'Enter change') || hasKey(body, 'Enter create');

const DESCRIBE = 'DESCRIBE THE SITE';
const DOMAIN = 'CHOOSE A DOMAIN';
const REVIEW = 'REVIEW THE SETTINGS';
/** The titles of the screens that show for a moment with no question, while setup looks something up. */
const PASSING = ['SET UP A NEW SITE', DESCRIBE, 'CHOOSE A CLOUDFLARE ACCOUNT', DOMAIN, REVIEW];
/**
 * One of Review's settings.
 * @param {string[]} body
 * @param {string} label
 */
const readSetting = (body, label) => readRows(body).find((row) => row.label === label);
/** The name every passing screen goes by. It is never the step the leg is said to have reached. */
const WAITING = 'waiting';

/**
 * Every screen a new site's owner meets when Cloudflare's token is supplied. The sign-in and resume screens are
 * left out on purpose: either one means that the clean room isn't set up as this leg needs, so it stops the leg
 * as an unknown screen.
 * @type {Screen[]}
 */
export const SCREENS = [
  // The grader passes a run whose log has this name.
  { ...setupScreen('done', 'YOUR SITE IS LIVE', null), end: 'done' },
  { ...setupScreen('failed', "SETUP DIDN'T FINISH", null), end: 'fail' },
  { ...setupScreen('stopped', 'SETUP STOPPED', null), end: 'fail' },
  // npm's own confirmation before it runs a package it has not cached.
  { name: 'npx', test: (p) => /Ok to proceed\?/.test(p) && !readScreen(p), answer: () => [{ type: 'y' }, ...enter] },
  // The typed command may wrap across lines and stays above every later screen, so it is the starting
  // screen only while it is the end of the pane, whitespace aside.
  { name: 'starting', test: (p, last, command) => squash(p).endsWith(squash(command)) || /^npm (warn|notice) /.test(last), answer: null },
  // A prompt under one of setup's screens means that setup ended there.
  { name: 'shell', test: (_p, last) => /[$#%]$/.test(last), answer: ({ command }) => [{ type: command }, ...enter] },
  setupScreen('welcome', 'SET UP A NEW SITE', () => enter, takesEnter),
  question('name', DESCRIBE, 'Site name', ({ name }) => [{ type: name }, ...enter]),
  // A list opens with its first choice marked, or the one setup suggests, so Enter takes it.
  question('kind', DESCRIBE, 'Kind of site', () => enter),
  question('theme', DESCRIBE, 'Theme', () => enter),
  question('crawlers', DESCRIBE, 'AI crawlers', () => enter),
  question('account', 'CHOOSE A CLOUDFLARE ACCOUNT', 'Account', () => enter),
  question('domain', DOMAIN, 'Domain', (_answers, pane) => chooseRow(pane, ZONE, 'domain')),
  // The field opens with the domain in it, and setup has no key that empties one.
  question('address', DOMAIN, 'Address', () => [{ key: 'Home' }, { type: HOST.slice(0, -ZONE.length) }, ...enter]),
  { ...setupScreen('wrong-address', REVIEW, null, (body) => readSetting(body, 'Address')?.value !== HOST), end: 'fail' },
  // A supplied token doesn't tell setup who the owner is. Creating the site with no email opens the email's question.
  setupScreen('email', REVIEW, ({ email }) => [{ paste: email }, ...enter], (body) => hasKey(body, 'Enter keep') && readSetting(body, 'Sign-in email')?.isMarked === true),
  setupScreen('review', REVIEW, (_answers, pane) => chooseRow(pane, 'Create the site', 'review'), (body) => isReviewList(body) && readSetting(body, 'Sign-in email')?.value === ''),
  setupScreen('create', REVIEW, (_answers, pane) => chooseRow(pane, 'Create the site', 'create'), isReviewList),
  setupScreen('progress', 'SETTING UP YOUR SITE', null),
  setupScreen('progress-done', 'YOUR SITE IS SET UP', null),
  ...PASSING.map((title) => setupScreen(WAITING, title, null, (body) => !takesEnter(body))),
];

/**
 * Names the screen a pane shows.
 * @param {string} pane the captured pane text
 * @param {string} [command] the line the owner typed, which the starting screen ends with
 * @returns {Screen | null} the screen, or null when the pane matches none
 */
export function identify(pane, command = commandFor({})) {
  const lines = pane.split('\n').map((l) => l.trimEnd()).filter((l) => l.trim() !== '');
  const last = lines.at(-1) ?? '';
  return SCREENS.find((s) => s.test(pane, last, command)) ?? null;
}

/** The text with all whitespace removed, so a command the terminal wrapped still matches itself. */
const squash = (/** @type {string} */ text) => text.replace(/\s+/g, '');

/** A failure that names the step the leg reached. */
export class ScriptedError extends Error {
  /**
   * @param {string} message what went wrong
   * @param {string} step the last screen the leg saw, or `start`
   */
  constructor(message, step) {
    super(message);
    this.name = 'ScriptedError';
    this.step = step;
  }
}

/**
 * What a failure calls the pane: the title of setup's screen and its open question, or else the first line
 * that has text, leaving out npm's `> ` banner lines.
 * @param {string} pane the captured pane text
 */
function title(pane) {
  const screen = readScreen(pane);
  if (screen) return [screen.title, readQuestion(screen.body)].filter(Boolean).join(': ');
  return pane.split('\n').map((l) => l.trim()).find((l) => l !== '' && !l.startsWith('> ')) ?? '';
}

/**
 * What stays the same while a pane shows one thing: the title and question of setup's screen, which can hold a
 * moving part, or else the whole text.
 * @param {string} pane the captured pane text
 */
const identityOf = (pane) => (readScreen(pane) ? title(pane) : pane);

/**
 * @typedef {object} Deps
 * @property {(args: string[]) => Promise<string>} tmux runs tmux with the leg's arguments and returns stdout
 * @property {(args: string[], env: Record<string, string | undefined>) => { exited: Promise<number> }} startShell
 *  starts `cleanroom shell`
 * @property {() => { kill(): void, exited: Promise<number> }} startStandIn starts the stand-in for the browser
 *  half, which ends by itself with 0 once the owner is signed in
 * @property {(event: Record<string, unknown>) => Promise<void> | void} record writes one `scripted.jsonl` line
 * @property {(ms: number) => Promise<void>} sleep the wait
 * @property {() => number} now the clock, epoch milliseconds
 * @property {(screen: string) => Promise<void> | void} [shot] photographs the real terminal at a new screen
 */

/**
 * The clean-room run id, which names the directory above the run directory (`<root>/<id>/run`).
 * @param {string} runDir the run directory
 * @returns {string}
 */
function runIdOf(runDir) {
  return path.basename(path.dirname(runDir));
}

const SHELL_ENV = ['PATH', 'HOME', 'TERM', 'LANG', 'XDG_RUNTIME_DIR', 'CLEANROOM_ROOT'];

/**
 * The environment `cleanroom shell` gets: a short allowlist and the dist-tag, so no inherited
 * secret reaches it. The setup token goes through `--secret`, never the environment.
 * @param {Record<string, string | undefined>} env the driver's environment
 * @returns {Record<string, string | undefined>}
 */
function shellEnv(env) {
  /** @type {Record<string, string | undefined>} */
  const out = { npm_config_tag: 'gate' };
  for (const name of SHELL_ENV) if (env[name] !== undefined) out[name] = env[name];
  return out;
}

/**
 * Plays the owner through `cairn new`.
 * @param {object} options
 * @param {string} options.runDir the run directory; the run id names its parent directory
 * @param {Record<string, string | undefined>} options.env `GATE_SITE_NAME`, `GATE_OWNER_EMAIL`, `GATE_CAIRN_BIN`, and `HOME`
 * @param {Deps} options.deps the shell, tmux, stand-in, record, and clock
 * @returns {Promise<{ ok: true, steps: string[] }>} the screens seen, in order
 * @throws {ScriptedError} on an unknown screen, a setup stop, a return to the prompt, a stand-in that failed
 *  to sign in, or 20 minutes
 */
export async function runScripted({ runDir, env, deps }) {
  const runId = runIdOf(runDir);
  const session = `cleanroom-${runId}-scripted`;
  const socket = path.join(env.HOME ?? os.homedir(), '.local', 'state', 'cleanroom', 'tmux-scripted.sock');
  const answers = { name: env.GATE_SITE_NAME || `Cairn gate ${runId}`, email: env.GATE_OWNER_EMAIL || DEFAULT_OWNER, command: commandFor(env) };
  /** @param {...string} args */
  const tmux = (...args) => deps.tmux(['-S', socket, ...args]);
  /** @param {...string} args */
  const send = (...args) => tmux('send-keys', '-t', session, ...args);
  // A finished screen can be taller than the window, and its title then stands above what the window shows.
  const readPane = () => tmux('capture-pane', '-p', '-S', `-${SCROLLBACK}`, '-t', session);

  const standIn = deps.startStandIn();
  /** @type {number | null} */
  let standInExit = null;
  standIn.exited.then((code) => (standInExit = code));
  let exitCode = null;
  const shell = deps.startShell(
    // npm exports the dist-tag to the launcher it runs; a local binary gets it only from here, and
    // without it `cairn new` fetches the engine at `latest`, which carries no template.
    ['shell', runId, '--tmux', session, '--socket', socket, '--secret', 'CF_WS_CAIRN_CLEANROOM_TOKEN:CAIRN_CF_SETUP_TOKEN', '--env', 'npm_config_tag=gate'],
    shellEnv(env),
  );
  shell.exited.then((code) => (exitCode = code));

  const started = deps.now();
  /** @type {string[]} */
  const steps = [];
  let reached = 'start';
  let last = null;
  let answeredIdentity = '';
  let answeredAt = 0;
  /** @type {Set<string>} */
  const answered = new Set();
  let unknownIdentity = null;
  let unknownSince = 0;
  try {
    for (;;) {
      if (exitCode !== null && exitCode !== 0) throw new ScriptedError(`cleanroom shell exited ${exitCode} at step "${reached}"`, reached);
      if (deps.now() - started > LIMIT_MS) throw new ScriptedError(`the leg took longer than 20 minutes; it reached step "${reached}"`, reached);
      const up = await tmux('has-session', '-t', session).then(() => true, () => false);
      let pane = up ? await readPane() : '';
      const screen = identify(pane, answers.command);
      if (screen) {
        unknownIdentity = null;
        // The prompt again with the typed command above it means the command ended, whether or not the
        // screen before it was also the shell.
        if (screen.name === 'shell' && answered.has('shell') && (last !== 'shell' || squash(pane).includes(squash(answers.command)))) {
          throw new ScriptedError(`the command ended and the pane is back at the shell prompt; it reached step "${reached}":\n${pane.trim()}`, reached);
        }
        if (screen.name !== last) {
          if (answered.has(screen.name)) {
            throw new ScriptedError(`setup asked "${screen.name}" again, so it refused the answer:\n${pane.trim()}`, reached);
          }
          last = screen.name;
          steps.push(screen.name);
          if (screen.name !== WAITING) {
            reached = screen.name;
            await deps.shot?.(screen.name);
          }
          if (screen.end === 'fail') throw new ScriptedError(`setup stopped at "${screen.name}": ${title(pane)}\n${pane.trim()}`, reached);
          if (screen.answer) {
            // The screenshot takes seconds, and the pane can move on in that time. A key sent for a
            // screen that is gone lands on the next one: run 2611101855's Enter, meant for the browser
            // screen, accepted the domain screen's first row, 907.life. So the pane is read again, and
            // only a screen that is still showing is answered, from the fresh pane.
            const fresh = await readPane();
            if (identify(fresh, answers.command)?.name !== screen.name) {
              last = '';
              await deps.sleep(POLL_MS);
              continue;
            }
            pane = fresh;
            for (const op of screen.answer(answers, pane)) {
              if ('key' in op) await send(op.key);
              else if ('paste' in op) await send('-l', `${PASTE_ON}${op.paste}${PASTE_OFF}`);
              else await send('-l', op.type);
            }
            answered.add(screen.name);
            answeredIdentity = identityOf(pane);
            answeredAt = deps.now();
          }
          await deps.record({ at: new Date(deps.now()).toISOString(), screen: screen.name, action: screen.answer ? 'answered' : 'seen' });
          if (screen.end === 'done') {
            // Setup hands over the sign-in link just before this screen, so the stand-in is still signing in.
            while (standInExit === null) {
              if (deps.now() - started > LIMIT_MS) throw new ScriptedError('setup finished, and the stand-in had not signed in at 20 minutes', reached);
              await deps.sleep(POLL_MS);
            }
            if (standInExit !== 0) throw new ScriptedError('setup finished, and the stand-in failed to sign in; stand-in.jsonl says why', reached);
            return { ok: true, steps };
          }
        } else if (screen.answer && identityOf(pane) === answeredIdentity && deps.now() - answeredAt >= ANSWER_MS) {
          throw new ScriptedError(`the "${screen.name}" screen did not take its answer in ${ANSWER_MS / 1000} seconds:\n${pane.trim()}`, reached);
        }
      } else if (pane.trim() !== '') {
        if (identityOf(pane) !== unknownIdentity) {
          unknownIdentity = identityOf(pane);
          unknownSince = deps.now();
        } else if (deps.now() - unknownSince >= UNKNOWN_MS) {
          throw new ScriptedError(`unknown screen "${title(pane)}" after step "${reached}":\n${pane.trim()}`, reached);
        }
      }
      await deps.sleep(POLL_MS);
    }
  } catch (error) {
    // Every end of the leg is in the log, so a reader of scripted.jsonl learns why it stopped.
    const reason = (error instanceof Error ? error.message : String(error)).split('\n')[0];
    // The log is best effort: a write that fails must not replace the error that ended the leg.
    try {
      await deps.record({ at: new Date(deps.now()).toISOString(), screen: reached, action: 'failed', reason });
    } catch {
      // Nothing more to report: the original error goes on to the caller.
    }
    throw error;
  } finally {
    standIn.kill();
  }
}

/**
 * The command the headless terminal runs to show the leg's pane: it prints a capture of the pane,
 * with its escape sequences, that the leg took with the tmux it drives. The headless terminal runs
 * in another root with a different tmux and no Homebrew, so it cannot attach to the leg's server.
 * The headless terminal runs the command under bash -c, so the path is single-quoted.
 * @param {string} captureFile the file holding the capture
 * @returns {string}
 */
export function shotCommand(captureFile) {
  return `cat '${captureFile.replaceAll("'", "'\\''")}'`;
}

/**
 * A child's exit code: 1 when a signal ended it, and 127 when it never started.
 * @param {import('node:child_process').ChildProcess} child
 * @returns {Promise<number>}
 */
const exitOf = (child) => new Promise((resolve) => child.on('exit', (code) => resolve(code ?? 1)).on('error', () => resolve(127)));

/**
 * The real dependencies: execFile for tmux, spawn for the shell and the stand-in.
 * @param {object} options
 * @param {string} options.runDir the run directory
 * @param {Record<string, string | undefined>} options.env the environment the children inherit
 * @param {string} [options.shotDir] where per-screen screenshots go; none are taken when absent
 * @param {boolean} [options.headed] opens a window for the stand-in's browser
 * @returns {Promise<Deps>}
 */
async function realDeps({ runDir, env, shotDir, headed = false }) {
  const log = await open(path.join(runDir, 'stand-in.log'), 'a', 0o600);
  /** @type {Deps} */
  const deps = {
    tmux: async (args) => (await execFileAsync('tmux', args)).stdout,
    startShell: (args, shellEnv) => {
      return { exited: exitOf(spawn('cleanroom', args, { env: shellEnv, stdio: 'ignore' })) };
    },
    startStandIn: () => {
      const child = spawn(process.execPath, [path.join(HERE, 'stand-in.mjs'), runDir, ...(headed ? ['--headed'] : [])], {
        env: { ...env, GATE_SITE_NAME: env.GATE_SITE_NAME || `Cairn gate ${runIdOf(runDir)}` },
        stdio: ['ignore', log.fd, log.fd],
      });
      return { kill: () => child.kill('SIGTERM'), exited: exitOf(child) };
    },
    record: (event) => appendFile(path.join(runDir, 'scripted.jsonl'), `${JSON.stringify(event)}\n`),
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    now: () => Date.now(),
  };
  if (shotDir) {
    const socket = path.join(env.HOME ?? os.homedir(), '.local', 'state', 'cleanroom', 'tmux-scripted.sock');
    const session = `cleanroom-${runIdOf(runDir)}-scripted`;
    deps.shot = async (name) => {
      const capture = path.join(shotDir, `${name}.capture`);
      await writeFile(capture, await deps.tmux(['-S', socket, 'capture-pane', '-p', '-e', '-t', session]));
      await execFileAsync('kitty-headless-shot', ['-o', shotDir, '-c', shotCommand(capture), 'sleep:1', `shot:${name}`]);
    };
  }
  return deps;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const runDir = process.argv[2];
  const shotAt = process.argv.indexOf('--shots');
  if (!runDir) {
    console.error('Usage: scripted.mjs <run dir> [--shots <dir>] [--headed] (start it through run-gate.sh)');
    process.exitCode = 2;
  } else {
    await mkdir(runDir, { recursive: true, mode: 0o700 });
    try {
      const deps = await realDeps({ runDir, env: process.env, shotDir: shotAt > 0 ? process.argv[shotAt + 1] : undefined, headed: process.argv.includes('--headed') });
      const { steps } = await runScripted({ runDir, env: process.env, deps });
      console.log(`scripted leg passed: ${steps.join(' > ')}`);
    } catch (error) {
      console.error(`scripted leg failed: ${error instanceof Error ? error.message : String(error)}`);
      process.exitCode = 1;
    }
  }
}
