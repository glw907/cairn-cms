# cf-account proof

The proof for task `cf-account` of `docs/internal/plans/2026-12-17-cf-spec.md`, measured on 2026-12-19
with `cf` 1.1.0, Node 26, and the engine linked from the task's worktree at
`19b959736f045c90181296933a80967012d8da97`.

## The setup

The scratch site is `examples/showcase` taken from `origin/cf-scratch-2` (`04a6a75dd`), the hand
conversion from research section C that `cf-serve` and `cf-green` proved on CI. It sat outside the
repository, in the session's job folder, with both engine dependencies pointed at this worktree. It
added one route, `src/routes/proof/+server.ts`, which reports `authTables`, `mediaBucket`, `keySet`,
`keyLength`, and `undeclaredSet`. It never returns a secret's value.

The config named the Worker `cairn-cf-proof` and the resources `cairn-cf-proof-auth` (D1, id
`321d1131-1aea-4616-a9ea-1dd5351171bd`), `cairn-cf-proof-app` (D1, id
`5a4b667a-5f02-4fc0-97d8-460889771c97`), and `cairn-cf-proof-media` (R2). Each was made with
`cf d1 create --name <name>` or `cf r2 buckets create --name <name>`; both commands refuse a
positional name with `Unknown command`.

Every `cf` run had `CF_SEND_TELEMETRY=false DO_NOT_TRACK=1` and the token `ws-cairn-gate`
(`CF_WS_CAIRN_GATE_TOKEN`) as `CLOUDFLARE_API_TOKEN`. `cf auth whoami --json` names one account,
`120c269ad6d3dfbe6d63a0bb53758ca0`, which holds the test zone `carin-test.org`. The second token
shape, `ws-cairn-cleanroom` (`CF_WS_CAIRN_CLEANROOM_TOKEN`), is dead: `cf auth whoami --json` exits 0
with `"tokenValid": null` and `"accounts": []`, and `cf d1 list` with it exits 1 with
`[9109] Invalid access token`.

## Facts

| Fact | Command | Exit | Quoted output | Outcome |
| --- | --- | --- | --- | --- |
| (a) | `cf deploy --prebuilt < /dev/null` on a Worker that doesn't exist yet, config declaring both secrets, neither set | 1 | `The following required secrets have not been set: GITHUB_APP_PRIVATE_KEY_B64, ANTHROPIC_API_KEY` and `This Worker does not exist yet, so secrets cannot be set in advance` | refuses |
| (b) | `cf deploy --prebuilt --secrets-file key.env < /dev/null`, the file holding `GITHUB_APP_PRIVATE_KEY_B64` alone, same config, Worker still absent | 1 | `[10057] cannot inherit bindings: no previous version exists [code: 10057]` and `400 Bad Request` | refuses |
| (c) | `cf workers secrets bulk-edit --worker cairn-cf-proof --file c2.json` setting the undeclared `CAIRN_PROOF_UNDECLARED`, then `cf deploy --prebuilt`, then `curl -s <address>/proof` | 0 | before the deploy `"undeclaredSet":true`; after it, `"undeclaredSet":true`, and `cf workers secrets list` still names `CAIRN_PROOF_UNDECLARED` | survives |
| (d) | `CI=1 cf d1 migrations apply 321d1131-1aea-4616-a9ea-1dd5351171bd --dir node_modules/@glw907/cairn-cms/migrations < /dev/null`, remote | 0 | `Using fallback value in non-interactive context: yes`, then `0000_auth.sql` to `0004_login_nonce.sql` each `"status": "✅"`; cf records each in `d1_migrations(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE, applied_at TIMESTAMP)` by file name, rows 1 to 5 | applies |
| (e) | the first deploy, a redeploy, and (d) with `CLOUDFLARE_ACCOUNT_ID` unset; a redeploy and (d) on both databases with it set to `120c269ad6d3dfbe6d63a0bb53758ca0`; `ws-cairn-gate` only | 0 | unset: `Deploy complete` at `https://cairn-cf-proof.glw907.workers.dev` and the five migrations applied; set: `Deploy complete`, `0000_signups.sql` applied, and `[]` for the auth database; the setup-token shape: `[9109] Invalid access token` | needs none, unmeasured |
| (f) | after the first deploy, `cf workers secrets update GITHUB_APP_PRIVATE_KEY_B64 --worker cairn-cf-proof --type secret_text --text <dummy>`, then `curl -s <address>/proof` with no deploy | 0 | `"keyLength":2236` before; `"keyLength":20` within 10 seconds; `cf workers versions list` gains a version, deployed at 100 percent | live |

Secret branch: B, by fact (a): refuses

Account branch: 2, by fact (e): needs none, unmeasured

The minted-key shape deploys and migrates with no account id. The setup-token shape couldn't be
measured, because the one token of that shape is no longer valid, so "Branches" gives 2.

## Deploy

The Worker answered at the address `cf deploy` printed, after (d) and with the key set:

```text
$ curl -s -o /dev/null -w '%{http_code}' https://cairn-cf-proof.glw907.workers.dev/
200
$ curl -s -o /dev/null -w '%{http_code}' https://cairn-cf-proof.glw907.workers.dev/admin/login
200
$ curl -s https://cairn-cf-proof.glw907.workers.dev/proof
{"authTables":["_cf_KV","audit_log","d1_migrations","editor","magic_token","preview_tokens","session","sqlite_sequence"],"mediaBucket":true,"keySet":true,"keyLength":4,"undeclaredSet":true}
```

The deploy that made the Worker used the branch B config: `ANTHROPIC_API_KEY` as a comment and
`GITHUB_APP_PRIVATE_KEY_B64` declared, with `cf deploy --prebuilt --secrets-file key.env`. It exited 0
and printed `Deployed cairn-cf-proof triggers` and the workers.dev address. With no `workersDev` and
no `previewUrls` in the config, cf turns both on and warns about each.

## What else the runs showed

1. **A declared secret in the deploy's environment beats `--secrets-file`.** With
   `GITHUB_APP_PRIVATE_KEY_B64` exported in the shell and a file holding a different value,
   `cf deploy --prebuilt --secrets-file` uploads the shell's value: a 4-character value in the
   environment and a 28-character one in the file left `"keyLength":4`. Without `--secrets-file`, a
   redeploy ignores the environment and keeps the Worker's value. The first branch B deploy ran
   in a shell that had sourced `~/.local/secrets`, so it uploaded the workstation's real
   `GITHUB_APP_PRIVATE_KEY_B64` (2,236 characters) in place of the file's dummy. `secrets update`
   then replaced it with a dummy, and the Worker and its versions were deleted. Every later run used
   an environment holding the token alone.
2. **`cf workers secrets bulk-edit --file` needs the map wrapped in `secrets`.** The file is sent as
   the raw request body. A file holding `{"NAME": {"type": "secret_text", "text": "..."}}` exits 0,
   prints the Worker's current secrets, and changes nothing: no version, no new name. A file holding
   `{"secrets": {"NAME": {...}}}` sets the secret, makes a new version, and deploys it.
3. **A redeploy keeps a declared secret it isn't given.** `cf deploy --prebuilt` with no secrets file
   left `keySet` true each time.
4. **(b) fails on `ANTHROPIC_API_KEY`.** The key reached the deploy, which then tried to carry the
   other declared secret over from a previous version that didn't exist.

## Leftovers

The leftover check, after `cf workers delete cairn-cf-proof --force`, `cf d1 delete <id> --force`
for each database, and `cf r2 buckets delete cairn-cf-proof-media --force`, each exit 0:

```text
$ cf auth whoami --json; echo $?
"id": "120c269ad6d3dfbe6d63a0bb53758ca0", "name": "glw907"
0
cf workers list: exit 0, grep -c cairn-cf-proof 0
cf d1 list: exit 0, grep -c cairn-cf-proof 0
cf r2 buckets list: exit 0, grep -c cairn-cf-proof 0
```

The workers.dev address now answers `404`.
