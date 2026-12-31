// cairn-cms: a preload that stops a Node process from opening a connection, looking up a name, or starting a program.
// Load it with `node --import <this file> ...`. Each way out throws, and says so on stderr even where the caller
// catches the throw. `deny-network.mjs` is the plainer one, for a command that may start programs.
import { createRequire, syncBuiltinESMExports } from 'node:module';
const require = createRequire(import.meta.url);
const ways = {
  net: ['connect', 'createConnection'],
  tls: ['connect'],
  dns: ['lookup', 'resolve'],
  'dns/promises': ['lookup', 'resolve'],
  child_process: ['spawn', 'spawnSync', 'exec', 'execSync', 'execFile', 'execFileSync', 'fork'],
};
const refuse = (way) => () => {
  process.stderr.write('reached ' + way + '\n');
  throw new Error('reached ' + way);
};
for (const [name, methods] of Object.entries(ways)) {
  for (const method of methods) require('node:' + name)[method] = refuse(name + '.' + method);
}
require('node:net').Socket.prototype.connect = refuse('net.Socket.connect');
globalThis.fetch = refuse('fetch');
syncBuiltinESMExports();
