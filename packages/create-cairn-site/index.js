#!/usr/bin/env node
// create-cairn-site: installs the cairn engine at this package's version in the current folder,
// unless the folder already has one, and runs `cairn new` with the arguments it was given.
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { isatty } from 'node:tty';

const ENGINE = '@glw907/cairn-cms';
const installed = join(process.cwd(), 'node_modules', ENGINE);

/**
 * Runs a program without a shell and passes stop signals on to it.
 * @param {string} command - the program
 * @param {string[]} args - its arguments
 * @param {import('node:child_process').StdioOptions} stdio - where its streams go
 * @returns {Promise<number>} its exit code, or 130 when a signal ended it
 */
function run(command, args, stdio) {
  return new Promise((resolve) => {
    const child = spawn(command, args, { stdio });
    const atTerminal = [0, 1, 2].some((fd) => isatty(fd));
    // A terminal sends Ctrl+C and a hang-up to the child as well. A second copy from here would
    // make `cairn new` quit at once, where the first lets it stop cleanly.
    for (const signal of ['SIGINT', 'SIGHUP', 'SIGTERM']) {
      process.on(signal, () => (signal === 'SIGTERM' || !atTerminal) && child.kill(signal));
    }
    child.on('error', (error) => {
      console.error(`create-cairn-site: ${error.message}`);
      resolve(1);
    });
    child.on('close', (code) => resolve(code ?? 130));
  });
}

/** Installs the engine at this package's version, with npm's output on stderr. */
function install() {
  const { version } = JSON.parse(readFileSync(new URL('package.json', import.meta.url), 'utf8'));
  // With no package.json here, npm would install into the nearest parent folder that has one.
  if (!existsSync('package.json')) writeFileSync('package.json', '{\n  "private": true\n}\n');
  // `npm create --silent` would silence this install too, and hide why it failed.
  const flags = ['--loglevel=notice', '--save-exact', '--ignore-scripts', '--no-audit', '--no-fund'];
  const args = ['install', ...flags, `${ENGINE}@${version}`];
  const stdio = ['ignore', 2, 2];
  if (process.platform !== 'win32') return run('npm', args, stdio);
  // Node can't start Windows' `npm.cmd` without a shell, so npm's script runs under Node. Another
  // package manager puts its own script in `npm_execpath`, so only npm's is taken from there.
  const script = process.env.npm_execpath ?? '';
  const bundled = join(dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js');
  return run(process.execPath, [basename(script) === 'npm-cli.js' ? script : bundled, ...args], stdio);
}

const failed = existsSync(join(installed, 'package.json')) ? 0 : await install();
const start = [join(installed, 'dist', 'cli', 'bin.js'), 'new', ...process.argv.slice(2)];
process.exitCode = failed || (await run(process.execPath, start, 'inherit'));
