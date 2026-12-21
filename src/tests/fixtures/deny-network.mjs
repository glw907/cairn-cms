// cairn-cms: a preload that denies a Node process the network, for a test that must prove a command
// makes no network call. Load it with `node --import <this file> ...`. Node 24, which CI runs, has
// no permission flag that refuses `fetch`, so this replaces the two places every outbound
// connection passes: a socket's connect and the DNS lookup. `fetch` then rejects with a cause whose
// message is `network denied: socket`, and `http.get` or `https.get` throws the same.
import dns from 'node:dns';
import net from 'node:net';

/**
 * Throws the error a denied call raises.
 * @param {string} what - The call that was refused.
 * @returns {never} Never returns.
 */
function deny(what) {
  throw new Error(`network denied: ${what}`);
}

net.Socket.prototype.connect = function connect() {
  deny('socket');
};
dns.lookup = () => deny('dns');
dns.promises.lookup = () => Promise.reject(new Error('network denied: dns'));
