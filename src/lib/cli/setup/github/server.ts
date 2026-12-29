// cairn-cms: the server on this computer that GitHub sends the owner's browser back to. GitHub's app
// form has to be posted from a web page, so the server also shows that page. Any program here, and any
// site open in the browser, can send it a request, so it trusts only the state it made for this run. The
// page holds that state, so it's shown only at an address with a key no other program can guess, and never
// under another host name. The pages after an install hold no state, and any program here can read them. The
// server is never given a provider's secret, and it scrubs what it sends regardless.
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo, Socket } from 'node:net';
import { finished } from 'node:stream/promises';
import { compareTokens, generateToken } from '../../../auth/crypto.js';
import { CairnError } from '../../../diagnostics/error.js';
import { renderLocalPage, type LocalPage } from './pages.js';

/** How long to wait for the owner to finish on GitHub. */
export const APPROVAL_MS = 15 * 60_000;

/** How long a browser gets to take its reply. It's on this computer, so it needs far less. */
const REPLY_MS = 1000;

/** The path GitHub sends the browser to after it creates the app. */
export const MANIFEST_PATH = '/manifest';

/** The path GitHub sends the browser to after an install. Its query is never read, since anyone can write one. */
export const INSTALLED_PATH = '/installed';

/** What GitHub's code can hold. It becomes part of a request's path, so a dot or a slash must not pass. */
const CODE = /^[\w-]{1,200}$/;

/** What the server is started with. */
export interface LocalServerOptions {
  /** The site's name, for each page's title. */
  readonly siteName: string;
  /** Takes the run's secrets out of what the server sends. */
  readonly scrub: (text: string) => string;
  /** The run's signal, which closes the server. */
  readonly signal?: AbortSignal;
}

/** The running server. */
export interface LocalServer {
  /** Its origin, `http://127.0.0.1` and the port. */
  readonly origin: string;
  /** The page's address, for the owner alone. It holds a key, and `/` without the key gets a 400 page. */
  readonly address: string;
  /** The value GitHub must send back with its redirect. */
  readonly state: string;
  /** Sets the page at `address`. */
  show(page: LocalPage): void;
  /**
   * Waits for GitHub's redirect after the owner creates the app. A redirect with another state, or with
   * a code of the wrong form, gets a 400 page and the wait goes on. A second one gets the first's answer,
   * so a server is good for one wait.
   * @param convert - trades the code for the app, and returns it with where to send the browser next
   * @returns the app, once the browser has been sent on
   * @throws CairnError `setup.approval-timed-out` after 15 minutes, with the server closed. An error from
   *  `convert` comes through as it is, and so does the reason the run's signal gives
   */
  waitForCode<App>(convert: (code: string) => Promise<{ app: App; next: string }>): Promise<App>;
  /** Whether GitHub's redirect for the new app came, so that the browser went on to GitHub's install page. */
  readonly sentOn: boolean;
  /**
   * Waits for a browser to come back from GitHub's install page. The visit proves nothing, since any
   * program here can make one. It's a reason to ask GitHub what is installed.
   * @param ms - how long to wait
   * @returns nothing when no browser came. Otherwise a function that answers the browsers that did with the
   *  page the server shows by then, and that settles once they have it. It's good for one call
   * @throws the reason the run's signal gives
   */
  waitForReturn(ms: number): Promise<(() => Promise<unknown>) | undefined>;
  /** Stops the server and drops its connections. A wait that's still open never settles. */
  close(): Promise<void>;
}

interface Reply {
  readonly status: number;
  readonly page?: LocalPage;
  /** Where the browser goes next. */
  readonly location?: string;
  /** Runs once the browser has the reply, since the caller may then close the server. */
  readonly sent?: () => void;
}

/** What every reply carries. The browser is told to load nothing, to keep no copy, and to ask again on another connection. */
const HEADERS = {
  'content-type': 'text/html; charset=utf-8',
  'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'",
  'cache-control': 'no-store',
  connection: 'close',
};

const REFUSED: Reply = { status: 400, page: { kind: 'wrong-state' } };

/** Starts the server on a loopback port the system picks. */
export async function startLocalServer({ siteName, scrub, signal }: LocalServerOptions): Promise<LocalServer> {
  const state = generateToken();
  const key = generateToken();
  let shown: LocalPage | undefined;
  let waiting: { accept?(code: string): Promise<Reply>; arrive?(): void; stop(): void; fail(reason: unknown): void } | undefined;
  let accepted: Promise<Reply> | undefined;
  // The browsers back from an install, each waiting for its reply. There is no list until a wait for one starts.
  let returned: ((reply: Reply) => void)[] | undefined;

  async function answer({ method, url = '', headers }: IncomingMessage): Promise<Reply> {
    const target = URL.parse(url, origin);
    if (`http://${headers.host}` !== origin || method !== 'GET' || target === null) return REFUSED;
    if (target.pathname === '/' && shown !== undefined) {
      return compareTokens(target.searchParams.get('key') ?? '', key) ? { status: 200, page: shown } : REFUSED;
    }
    if (target.pathname === INSTALLED_PATH) {
      if (returned === undefined) return REFUSED;
      const reply = new Promise<Reply>((resolve) => returned?.push(resolve));
      waiting?.arrive?.();
      return reply;
    }
    if (target.pathname !== MANIFEST_PATH) return { status: 404 };
    const code = target.searchParams.get('code') ?? '';
    if (!compareTokens(target.searchParams.get('state') ?? '', state) || !CODE.test(code)) return REFUSED;
    // The code works once, so a reload or a second app gets the first answer.
    accepted ??= waiting?.accept?.(code);
    return accepted ?? REFUSED;
  }

  async function respond(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const { status, page, location, sent } = await answer(request);
    response.writeHead(status, { ...HEADERS, ...(location !== undefined && { location: scrub(location) }) });
    response.end(page && scrub(renderLocalPage(siteName, page)));
    // The run waits here, so a program that never reads its reply loses the connection.
    const late = setTimeout(() => request.socket.destroy(), REPLY_MS);
    // A browser that went away has no use for the reply, and the run goes on.
    await finished(response).catch(() => undefined);
    clearTimeout(late);
    sent?.();
  }

  // A connection gets one reply, so a program can't have thousands of pages made by asking once. Node's own limit
  // on requests leaves out HTTP/1.0.
  const used = new WeakSet<Socket>();
  const server = createServer((request, response) => {
    if (used.has(request.socket)) return void request.socket.destroy();
    used.add(request.socket);
    respond(request, response).catch(() => response.destroy());
  });
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject).listen(0, '127.0.0.1', resolve);
  });
  const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  async function close(): Promise<void> {
    signal?.removeEventListener('abort', abort);
    waiting?.stop();
    server.closeAllConnections();
    if (server.listening) await new Promise((resolve) => server.close(resolve));
  }
  async function abort(): Promise<void> {
    waiting?.fail(signal?.reason);
    await close();
  }
  signal?.addEventListener('abort', abort);
  if (signal?.aborted) await abort();

  return {
    origin,
    address: `${origin}/?key=${key}`,
    state,
    show(page) {
      shown = page;
    },
    waitForCode(convert) {
      return new Promise((resolve, reject) => {
        if (signal?.aborted) return reject(signal.reason);
        const timer = setTimeout(async () => {
          await close();
          const message = "GitHub didn't send back the approval of the new app within 15 minutes";
          reject(new CairnError('setup.approval-timed-out', { message }));
        }, APPROVAL_MS);
        const stop = () => {
          clearTimeout(timer);
          waiting = undefined;
        };
        const accept = async (code: string): Promise<Reply> => {
          stop();
          try {
            const { app, next } = await convert(code);
            return { status: 302, location: next, sent: () => resolve(app) };
          } catch (err) {
            return { status: 500, page: { kind: 'failed' }, sent: () => reject(err) };
          }
        };
        waiting = { accept, stop, fail: reject };
      });
    },
    get sentOn() {
      return accepted !== undefined;
    },
    waitForReturn(ms) {
      const browsers = (returned ??= []);
      return new Promise((resolve, reject) => {
        if (signal?.aborted) return reject(signal.reason);
        const settle = () => {
          stop();
          const arrived = browsers.splice(0);
          const answerAll = () => Promise.all(arrived.map((reply) => new Promise<void>((sent) => reply({ status: 200, page: shown, sent }))));
          resolve(arrived.length === 0 ? undefined : answerAll);
        };
        const timer = setTimeout(settle, ms);
        const stop = () => {
          clearTimeout(timer);
          waiting = undefined;
        };
        waiting = { arrive: settle, stop, fail: reject };
        if (browsers.length > 0) settle();
      });
    },
    close,
  };
}
