// cairn-cms: asks the terminal for its background color (OSC 11) with a device-attributes request behind
// it, and writes what came back, and after how long, to the file named as the first argument.
import { writeFileSync } from 'node:fs';
const [, , out, waitBefore = '0'] = process.argv;
const { stdin, stdout } = process;
const chunks = [];
await new Promise((r) => setTimeout(r, Number(waitBefore)));
stdin.setRawMode(true);
stdin.resume();
const asked = Date.now();
let ended;
const done = new Promise((resolve) => {
  const timer = setTimeout(() => resolve('timeout'), 1000);
  stdin.on('data', (chunk) => {
    chunks.push(chunk);
    const all = Buffer.concat(chunks).toString('latin1');
    if (/\x1b\[\?[\d;]*c/.test(all) && ended === undefined) {
      ended = Date.now() - asked;
      clearTimeout(timer);
      setTimeout(() => resolve('da1'), 300);
    }
  });
});
stdout.write('\x1b]11;?\x1b\\\x1b[c');
const how = await done;
stdin.setRawMode(false);
stdin.pause();
const all = Buffer.concat(chunks).toString('latin1');
const color = /\x1b\]11;([^\x07\x1b]*)(?:\x07|\x1b\\)/.exec(all)?.[1] ?? 'none';
const line = `probe: ${how} ended ${ended ?? 'never'} ms color ${color} chunks ${chunks.length}`;
writeFileSync(out, `${line}\n`);
console.log(line);
await new Promise((r) => setTimeout(r, 4000));
