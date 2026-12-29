// cairn-cms: a stand-in for Cloudflare's `cf`. A test sets two variables. CAIRN_FAKE_CF_SCENARIOS names a
// JSON file, a list of `{ match, stdout, stderr, exit }`, where `match` is a list of leading arguments and
// the rest are optional. CAIRN_FAKE_CF_LOG names a file that gets one JSON line for each call, holding its
// `args` and `env`. The first scenario whose `match` begins the call answers it. A call that none matches
// exits 64, so a test never passes on a reply it didn't write.
import { appendFileSync, readFileSync } from 'node:fs';

const args = process.argv.slice(2);
const { CAIRN_FAKE_CF_SCENARIOS: scenarios, CAIRN_FAKE_CF_LOG: log } = process.env;
appendFileSync(log, `${JSON.stringify({ args, env: process.env })}\n`);
const found = JSON.parse(readFileSync(scenarios, 'utf8')).find(({ match }) =>
  match.every((word, index) => args[index] === word),
);
if (found === undefined) {
  process.stderr.write(`_fake-cf: no scenario matches ${args.join(' ')}\n`);
  process.exitCode = 64;
} else {
  process.stdout.write(found.stdout ?? '');
  process.stderr.write(found.stderr ?? '');
  process.exitCode = found.exit ?? 0;
}
