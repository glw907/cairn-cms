// cairn-cms: what the harnesses that install the packed engine share. Each packs the working engine, installs
// the tarball into a site outside the repository, and serves that site on a fixed port. This module
// holds the command runner, the pack and the proof that the install matches it, and the servers and
// folders a run must not leave behind.
import { createHash } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, openSync, readFileSync, renameSync, rmSync } from 'node:fs';
import net from 'node:net';
import { join, relative } from 'node:path';
import { walk } from '../walk-files.mjs';

/** Every child process a run started that still runs, killed on exit. @type {Set<import('node:child_process').ChildProcess>} */
const servers = new Set();
/** Directories outside the repository the run made, removed on exit. @type {string[]} */
const scratch = [];

process.on('exit', () => {
  for (const server of servers) stop(server);
  for (const dir of scratch.splice(0)) rmSync(dir, { recursive: true, force: true });
});
for (const signal of /** @type {const} */ (['SIGINT', 'SIGTERM', 'SIGHUP'])) {
  process.on(signal, () => process.exit(1));
}

/** A failure the report names; thrown so the cleanup still runs. */
export class HarnessFailure extends Error {}

/**
 * Remove a directory when the process exits, a failure or a signal included.
 * @param {string} dir
 */
export function removeOnExit(dir) {
  scratch.push(dir);
}

/**
 * Stop a server and everything it started. A server too busy to act on the first signal is killed
 * three seconds later, because a live child keeps this process from exiting.
 * @param {import('node:child_process').ChildProcess} server
 */
export function stop(server) {
  servers.delete(server);
  if (server.pid === undefined || server.exitCode !== null) return;
  try {
    process.kill(-server.pid, 'SIGTERM');
  } catch {
    // The group is already gone.
    return;
  }
  const { pid } = server;
  const kill = setTimeout(() => {
    try {
      process.kill(-pid, 'SIGKILL');
    } catch {
      // It exited after the first signal.
    }
  }, 3_000);
  server.once('exit', () => clearTimeout(kill));
}

/**
 * Run a command to completion, failing with its output when it exits nonzero.
 * @param {string} command
 * @param {string[]} args
 * @param {{ cwd: string, env?: NodeJS.ProcessEnv }} options
 * @returns {string} stdout
 */
export function run(command, args, { cwd, env = process.env }) {
  const result = spawnSync(command, args, { cwd, env, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (result.status !== 0) {
    throw new HarnessFailure(
      `${command} ${args.join(' ')} failed (exit ${result.status}) in ${cwd}:\n${result.stdout}\n${result.stderr}`,
    );
  }
  return result.stdout;
}

/**
 * Whether something already accepts connections on the port.
 * @param {number} port
 * @returns {Promise<boolean>}
 */
function listening(port) {
  return new Promise((done) => {
    const socket = net.connect({ port, host: 'localhost' });
    socket.once('connect', () => {
      socket.destroy();
      done(true);
    });
    socket.once('error', () => done(false));
  });
}

/**
 * Where a served site's output goes.
 * @param {string} cwd the site
 * @param {string} script the npm script that serves it
 */
const logPath = (cwd, script) => join(cwd, `${script}.log`);

/**
 * What a site's server has printed so far.
 * @param {string} cwd the site
 * @param {string} script the npm script that serves it
 * @returns {string}
 */
export const serverLog = (cwd, script) => readFileSync(logPath(cwd, script), 'utf8');

/**
 * Serve a site through one of its npm scripts, and wait until it is ready. `--strictPort` makes a
 * taken port fail the serve, and the pre-check names the port before that. A server that exits
 * early, or is never ready, fails with what it printed.
 * @param {object} options
 * @param {string} options.cwd the site
 * @param {string} options.script the npm script to run, `preview` or `dev`; its output goes to `<script>.log` in the site
 * @param {number} options.port
 * @param {string} options.portVariable the environment variable that moves the port, named when it is taken
 * @param {NodeJS.ProcessEnv} [options.env]
 * @param {(signal: AbortSignal) => Promise<boolean>} options.ready whether the server is up, asked
 *   again half a second after each no; a throw counts as no. It passes the signal to its request, so
 *   that a server that accepts a request and never answers still runs out of time
 * @param {string} options.until what `ready` waits for, as the timeout message names it
 * @returns {Promise<import('node:child_process').ChildProcess>}
 */
export async function startServer({ cwd, script, port, portVariable, env = process.env, ready, until }) {
  if (await listening(port)) throw new HarnessFailure(`port ${port} already has a listener; stop it or set ${portVariable}`);
  const log = openSync(logPath(cwd, script), 'w');
  const args = ['run', script, '--', '--port', String(port), '--strictPort'];
  const server = spawn('npm', args, { cwd, env, detached: true, stdio: ['ignore', log, log] });
  servers.add(server);
  const deadline = Date.now() + 90_000;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) {
      throw new HarnessFailure(`the ${script} server exited early (${server.exitCode}):\n${serverLog(cwd, script)}`);
    }
    try {
      if (await ready(AbortSignal.timeout(Math.max(1, deadline - Date.now())))) return server;
    } catch {
      // Not listening yet, or out of time.
    }
    await new Promise((done) => setTimeout(done, 500));
  }
  // A running child would keep this process from exiting.
  stop(server);
  throw new HarnessFailure(`the ${script} server did not ${until} on port ${port} within 90s:\n${serverLog(cwd, script)}`);
}

/**
 * The SHA-256 of a file.
 * @param {string} path
 * @returns {string}
 */
function hash(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

/**
 * Pack a workspace into a directory under a name carrying its content digest, so npm's
 * content-addressed cache cannot serve an older build of the same version.
 * @param {string} packageDir
 * @param {string} into
 * @returns {string} the tarball path
 */
export function pack(packageDir, into) {
  const name = run('npm', ['pack', '--pack-destination', into, '--silent', '--ignore-scripts'], { cwd: packageDir })
    .trim()
    .split('\n')
    .pop();
  const packed = join(into, /** @type {string} */ (name));
  const renamed = join(into, `${hash(packed).slice(0, 12)}-${name}`);
  renameSync(packed, renamed);
  return renamed;
}

/**
 * Confirm an installed package is byte-for-byte the tarball just packed.
 * @param {string} tarball
 * @param {string} installed the package's directory under the install's node_modules
 * @param {string} into a directory to extract into
 * @returns {number} how many files matched
 */
export function verifyInstalled(tarball, installed, into) {
  mkdirSync(into, { recursive: true });
  run('tar', ['xzf', tarball, '-C', into], { cwd: into });
  const packed = join(into, 'package');
  let compared = 0;
  for (const file of walk(packed, () => true)) {
    const counterpart = join(installed, relative(packed, file));
    if (!existsSync(counterpart)) throw new HarnessFailure(`${relative(packed, file)} is in the pack but missing from the install`);
    if (hash(counterpart) !== hash(file)) {
      throw new HarnessFailure(`${relative(packed, file)} differs between the pack and the install (a stale cached build)`);
    }
    compared += 1;
  }
  return compared;
}
