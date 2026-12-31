// cairn-cms: opens a page in the owner's browser. Some addresses setup opens are secrets, such as the link that
// signs the owner in, and any user of the computer can read a command's arguments. So the browser gets the path
// of a private file. The file leads to a page setup serves once on this computer, and that page leads to the
// address. The address itself is in neither the command nor the file.
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { generateToken } from '../../auth/crypto.js';
import { startProgram } from '../site/child.js';
import { makePrivateDir } from './key-file.js';
import { WORK_DIR } from './write-files.js';

/** Opens pages for one run of setup. */
export interface Opener {
  /** Opens an address, and says nothing when it can't: every address setup opens is also on the screen. */
  open(address: string): void;
  /**
   * Removes what the opened pages left on this computer.
   * @param grace - milliseconds to wait for a browser that is still starting
   * @returns whether the browser took the last address it was given
   */
  close(grace?: number): Promise<boolean>;
}

/** A page on its way to the browser. */
interface OpenedPage {
  /** Settles with whether the browser has the address, once it does or can't get it. */
  readonly done: Promise<boolean>;
  discard(): Promise<void>;
}

const EXPLORER = 'explorer.exe';

/** Returns the program that opens a file on this platform. */
function findProgram(): string {
  if (process.platform === 'win32') return EXPLORER;
  return process.platform === 'darwin' ? 'open' : 'xdg-open';
}

/** Serves one redirect to the address and starts the browser on a file that leads to it. */
async function openPage(root: string, program: string, address: string): Promise<OpenedPage> {
  const path = `/${generateToken()}`;
  const file = join(root, WORK_DIR, `open-${randomBytes(8).toString('hex')}.html`);
  let finish: (isTaken: boolean) => void = () => {};
  const done = new Promise<boolean>((resolve) => {
    finish = resolve;
  });
  let isUsed = false;
  const server = createServer((request, response) => {
    const headers = { 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', connection: 'close' };
    if (isUsed || request.method !== 'GET' || request.url !== path) return void response.writeHead(404, headers).end();
    isUsed = true;
    response.writeHead(302, { ...headers, location: address }).end(() => finish(true));
  });
  const discard = async (): Promise<void> => {
    server.close();
    server.closeAllConnections();
    await rm(file, { force: true }).catch(() => undefined);
  };
  try {
    await makePrivateDir(root);
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const { port } = server.address() as AddressInfo;
    const target = `http://127.0.0.1:${port}${path}`;
    const html = `<!doctype html><meta charset="utf-8"><meta name="referrer" content="no-referrer"><meta http-equiv="refresh" content="0;url=${target}"><title>Cairn setup</title>\n`;
    await writeFile(file, html, { flag: 'wx', mode: 0o600 });
    // Windows Explorer exits with 1 even after it opened the file.
    const onFail = (code?: number | null): void => {
      if (program !== EXPLORER || code !== 1) finish(false);
    };
    startProgram(program, [file], { cwd: root, onFail });
  } catch (err) {
    await discard();
    throw err;
  }
  return { done, discard };
}

/**
 * Makes the opener for one run of setup.
 * @param root - the site's folder, where the private files go
 * @param program - the program to start in place of the platform's own. Only a test gives one
 */
export function createOpener(root: string, program: string = findProgram()): Opener {
  const pages: Promise<OpenedPage | undefined>[] = [];
  return {
    open(address) {
      pages.push(openPage(root, program, address).catch(() => undefined));
    },
    async close(grace = 0) {
      const opened = await Promise.all(pages);
      const last = opened.at(-1)?.done;
      const all = Promise.all(opened.map((page) => page?.done));
      await Promise.race([all, sleep(grace, undefined, { ref: false })]);
      // An earlier page that never opened can use up the wait, so the last one is asked by itself.
      const isTaken = (await Promise.race([last, sleep(0, false)])) ?? false;
      await Promise.all(opened.map((page) => page?.discard()));
      return isTaken;
    },
  };
}
