# A site is a cf project

## Status

Accepted

## Context

Cloudflare's `cf` CLI replaces Wrangler, and its project file is `cloudflare.config.ts`. Geoff ruled on
2026-12-17 that the beta uses `cf` in place of Wrangler. No live site migrates: each is rebuilt from setup, so
there is no period in which the engine serves both. `cf` 1.1.0's `cf migrate` refuses a SvelteKit project,
though `cf build`, `cf dev`, `cf deploy`, and `cf workers types` run on one converted by hand.
`@sveltejs/adapter-cloudflare` 10 reads `cloudflare.config.ts` and still depends on `wrangler` for its
`vite dev` proxy.

`cf-account` deployed a converted showcase to the test account on 2026-12-19, and its proof is
`docs/internal/plans/2026-12-17-cf-account-proof.md`. A first `cf deploy --prebuilt` refuses while a
declared secret is unset (fact (a)). The minted deploy key deploys and migrates with no account id, and
the owner's setup token couldn't be measured, because the one token of that shape is no longer valid
(fact (e)).

## Decision

The options were:

1. Stay on Wrangler until `cf migrate` supports SvelteKit.
2. Write both configs for a while.
3. Move now: setup writes `cloudflare.config.ts`, and nothing in the repository runs a Wrangler command or
   writes a Wrangler file.

We pick option 3. Option 1 ships a beta on the tool Cloudflare is replacing. Option 2 has no site that needs
it.

- `cloudflareConfig(record, resources)` in `src/lib/scaffold/cloudflare.ts` writes the file as an owner's
  file. It declares each binding and the GitHub key. cf has no optional secret, and a first deploy refuses
  with a declared secret unset, so the `ANTHROPIC_API_KEY` line is a comment the owner uncomments after
  setting the secret. How a first deploy gets the GitHub key is round `setup`'s design;
  `cf-account` supplied it with `cf deploy --secrets-file`.
- The config carries the real D1 id, because `cf d1 migrations apply` takes an id and a database declared
  by name alone has no local migration path.
- The config carries the account id: `CloudflareResources` gains `accountId`, and `cloudflareConfig`
  writes it. The minted key needs no id, but the setup token's shape is unmeasured, and an id in the config
  works with either token. An account id isn't a secret, and a second repository secret would be a second
  setup step.
- A resource id has one copy outside the config: the `migrate` script in the site's `package.json`. The
  generated deploy workflow runs `npm run migrate:remote` and `npx cf deploy --prebuilt`, so it stays a fixed text
  (record 0011). The site's `record.test.ts` fails when the script and the config differ.
- Worker types come from `.cloudflare/types/index.d.ts`, which the build infers from the config. A site
  commits no types file and no list of secret names.
- A site pins `cf` to an exact version, since it starts with no lockfile.
- The `wrangler` package stays in a site's lockfile as the adapter's dependency.

## Consequences

A made site deploys through Actions or Workers Builds with no change of config. The engine builds on a pairing
`cf migrate` doesn't yet support, so a scheduled workflow installs the newest `cf`, adapter, and Vite plugin
each week, builds the showcase, and dry-run deploys it. Undoing this after six months means a second scaffold
writer and a conversion of every made site.

A declared secret in the deploy process's environment overrides the value in the `--secrets-file` file, so
whatever runs the first deploy must not export a different value under the same name. Undoing the account
id means deleting one field from the writer and one line from each made site's config.
