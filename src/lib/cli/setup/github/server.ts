// cairn-cms: the server on this computer that GitHub sends the owner's browser back to. GitHub's app
// form has to be posted from a web page, so the server also shows that page. Any program here, and any
// site open in the browser, can send it a request, so it trusts only the state it made for this run. It
// also refuses a request made under another host name, or a site that points its name at this computer
// could read the state from the page. It's never given a secret, and it scrubs what it sends regardless.
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { finished } from 'node:stream/promises';
import { compareTokens, generateToken } from '../../../auth/crypto.js';
import { CairnError } from '../../../diagnostics/error.js';
import { renderLocalPage, type LocalPage } from './pages.js';

/** How long to wait for the owner to finish on GitHub. */
const APPROVAL_MS = 15 * 60_000;

/** The path GitHub sends the browser to after it creates the app. */
export const MANIFEST_PATH = '/manifest';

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
  /** The value GitHub must send back with its redirect. */
  readonly state: string;
  /** Sets the page at `/`. */
  show(page: LocalPage): void;
  /**
   * Waits for GitHub's redirect after the owner creates the app. A redirect with another state, or with
   * a code of the wrong form, gets a 400 page and the wait goes on. A second one gets the first's answer.
   * @param convert - trades the code for the app, and returns it with where to send the browser next
   * @returns the app, once the browser has been sent on
   * @throws CairnError `setup.approval-timed-out` after 15 minutes, with the server closed. An error from
   *  `convert` comes through as it is, and so does the reason the run's signal gives
   */
  waitForCode<App>(convert: (code: string) => Promise<{ app: App; next: string }>): Promise<App>;
  /** Stops the server and drops its connections. */
  close(): Promise<void>;
}

interface Reply {
  readonly status: number;
  readonly headers?: Readonly<Record<string, string>>;
  readonly body?: string;
  /** Runs once the browser has the reply, since the caller may then close the server. */
  readonly sent?: () => void;
}

/** Starts the server on a loopback port the system picks. */
export async function startLocalServer({ siteName, scrub, signal }: LocalServerOptions): Promise<LocalServer> {
  const state = generateToken();
  let shown: LocalPage | undefined;
  let accept: ((code: string) => Promise<Reply>) | undefined;
  let accepted: Promise<Reply> | undefined;

  const show = (status: number, page: LocalPage): Reply => ({
    status,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'",
    },
    body: renderLocalPage(siteName, page),
  });

  async function answer({ method, url = '', headers }: IncomingMessage): Promise<Reply> {
    const target = URL.parse(url, origin);
    if (`http://${headers.host}` !== origin || method !== 'GET' || target === null) return show(400, { kind: 'wrong-state' });
    if (target.pathname === '/' && shown !== undefined) return show(200, shown);
    if (target.pathname !== MANIFEST_PATH) return { status: 404 };
    const code = target.searchParams.get('code') ?? '';
    if (!compareTokens(target.searchParams.get('state') ?? '', state) || !CODE.test(code)) {
      return show(400, { kind: 'wrong-state' });
    }
    // The code works once, so a reload or a second app gets the first answer.
    accepted ??= accept?.(code);
    return accepted ?? show(400, { kind: 'wrong-state' });
  }

  async function respond(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const { status, headers = {}, body = '', sent } = await answer(request);
    const clean = Object.entries(headers).map(([name, value]) => [name, scrub(value)]);
    response.writeHead(status, { ...Object.fromEntries(clean), 'cache-control': 'no-store' }).end(scrub(body));
    // A browser that went away has no use for the reply, and the run goes on.
    await finished(response).catch(() => undefined);
    sent?.();
  }

  const server = createServer((request, response) => {
    respond(request, response).catch(() => response.destroy());
  });
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject).listen(0, '127.0.0.1', resolve);
  });
  const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  async function close(): Promise<void> {
    signal?.removeEventListener('abort', close);
    server.closeAllConnections();
    if (server.listening) await new Promise((resolve) => server.close(resolve));
  }
  signal?.addEventListener('abort', close);
  if (signal?.aborted) await close();

  return {
    origin,
    state,
    show(page) {
      shown = page;
    },
    waitForCode(convert) {
      return new Promise((resolve, reject) => {
        const settle = () => {
          clearTimeout(timer);
          signal?.removeEventListener('abort', stop);
          accept = undefined;
        };
        const stop = () => {
          settle();
          reject(signal?.reason);
        };
        const timer = setTimeout(async () => {
          settle();
          await close();
          reject(new CairnError('setup.approval-timed-out', { message: "GitHub didn't send back the new app within 15 minutes" }));
        }, APPROVAL_MS);
        if (signal?.aborted) return stop();
        signal?.addEventListener('abort', stop);
        accept = async (code) => {
          settle();
          try {
            const { app, next } = await convert(code);
            return { status: 302, headers: { location: next }, sent: () => resolve(app) };
          } catch (err) {
            return { ...show(500, { kind: 'failed' }), sent: () => reject(err) };
          }
        };
      });
    },
    close,
  };
}
