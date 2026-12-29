// cairn-cms: a loopback server that stands in for GitHub, so a test drives setup's real HTTP client. A
// test gives it routes, and it records every request it gets. A route it wasn't given answers as
// GitHub does, with a 404 and a message.
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

/** What a route answers. The status is 200 unless it says otherwise. */
export interface FakeReply {
  readonly status?: number;
  readonly headers?: Readonly<Record<string, string>>;
  /** A value sent as JSON. */
  readonly json?: unknown;
  /** A body sent as it is, in place of `json`. */
  readonly text?: string;
}

/** A request the server got. */
export interface FakeRequest {
  readonly method: string;
  /** The path with its query. */
  readonly path: string;
  readonly headers: Readonly<Record<string, string | string[] | undefined>>;
  /** The body's text, empty when none was sent. */
  readonly body: string;
}

/**
 * Answers by method and path, as in `'GET /app/installations'`. The key leaves the query out. A function
 * can answer from the request, and one whose promise never settles leaves the request waiting.
 */
export type FakeRoutes = Readonly<Record<string, FakeReply | ((request: FakeRequest) => FakeReply | Promise<FakeReply>)>>;

/** A running stand-in. */
export interface FakeGithub {
  readonly origin: string;
  /** Every request so far, in order. */
  readonly requests: readonly FakeRequest[];
  close(): Promise<void>;
}

/** Starts a stand-in on a free loopback port. The test closes it. */
export async function startFakeGithub(routes: FakeRoutes): Promise<FakeGithub> {
  const requests: FakeRequest[] = [];
  const server = createServer(async (incoming, outgoing) => {
    let body = '';
    for await (const chunk of incoming.setEncoding('utf8')) body += chunk;
    const { method = '', url: path = '', headers } = incoming;
    const request = { method, path, headers, body };
    requests.push(request);
    const route = routes[`${method} ${path.split('?')[0]}`] ?? { status: 404, json: { message: 'Not Found' } };
    const reply = typeof route === 'function' ? await route(request) : route;
    const text = reply.text ?? (reply.json === undefined ? '' : JSON.stringify(reply.json));
    outgoing.writeHead(reply.status ?? 200, { 'content-type': 'application/json', ...reply.headers }).end(text);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return {
    origin: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    requests,
    async close() {
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
    },
  };
}
