# cairn showcase

This is Waymark, cairn's starter template: a complete, working cairn site built in the DaisyUI and Tailwind idiom. The engine's e2e and design suites run against this directory in CI. The `cairn-extending-a-site` skill's adopt-cairn reference builds the same engine wiring by hand in a bare SvelteKit app.

The showcase depends on cairn through the relative `file:../..` path, so it always builds against the engine version in this checkout, not a published release.

## Run it locally

From the root of the cairn repository, install the engine's packages first, and then the showcase's:

```sh
npm ci
cd examples/showcase
npm ci
CAIRN_DEV_BACKEND=1 npm run dev
```

`CAIRN_DEV_BACKEND=1` runs the admin against cairn's development backend, so it needs no GitHub App, database, or email setup. `/admin` opens with you signed in as the owner.

## What to do with it

Read it as the worked example. Once you have your site, restyle or replace it however you like. For the contracts it uses, start at the packaged skills under [`skills/`](../../skills/), and read each export's doc comment for its full contract.

## Fixture convention

This directory also serves as a sample of the site the engine writes, and a test holds it to that.
`src/tests/unit/scaffold-showcase-equal.test.ts` compares it with what `siteFiles` writes for the
showcase's record. Shells and generated files must match byte for byte. Every other file must be
one the site's owner writes, or an entry in
[`scaffold-exceptions.json`](scaffold-exceptions.json).

An exception is a fixture for the engine's tests, and a new site doesn't include it. For
example, the three files under `src/routes/probe-craft` are the admin design lab, and
`src/routes/(site)/+layout.server.ts` is a fixture load returning `siteLayoutSentinel`, which
`e2e/preview.spec.ts` uses to prove what a group layout leaks into a preview page's payload.

To add a fixture, add an entry to `scaffold-exceptions.json` with the file's path and the reason it
exists. An entry names one file. It never names a folder, a shell, or a generated path.
