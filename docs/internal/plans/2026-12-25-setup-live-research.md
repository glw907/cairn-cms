# Research for round `setup-live`

This file holds the evidence for `2026-12-25-setup-live-spec.md`. A builder reads the section its task names, and
Geoff doesn't need to read any of it. Every fact was read at `5c5f088c663041ed1d7eced435fd0d6a2d3f3f6c`, the tip of
`main` on 2026-12-25.

Each fact carries one of four labels. **Ran** means the spec's writer ran the command in a copy of the repository
outside it. **Read** means the writer read the file or the help text. **Measured** means the brainstorming session
measured it against Cloudflare or GitHub on 2026-12-25 with `cf` 1.4.0 and the test account `glw907-test`, and
deleted every test resource afterwards. **Cited** means a vendor's page says it, and section 15 holds the quote.
A claim with no label is a design call, and the spec's "Calls Claude made" lists it.

## 1. Rulings and sources

Geoff's words, each with what it settled.

- 2026-12-25: "I'd like to continue to progress cairn towards a beta release, and I'm wondering if there's work we
  could do in paralell to the setup-screens chain." This round is that work. Only its design ran beside the chain.
- Offered design now, a second build chain, or engine hardening: "1". His November ruling that rounds build one at
  a time stands, so this chain starts after `setup-screens` closes.
- Offered that setup creates the deploy token, that the owner makes a narrower one by hand, or that setup creates
  it and the docs show a swap: "1". He was told the token "covers every Worker in the account", that it "needs
  database access too, probably account-wide", that setup would state the reach plainly, and that an owner with
  other important sites could use a separate Cloudflare account.
- Offered that the owner creates the repository first or that setup creates it: "1". He was told GitHub's install
  page starts on "All repositories", and that when the owner misses it, "setup spots it, removes the install, and
  reopens the page with the right repository selected".
- Shown the whole design: "No. This sounds good and you can continue." That settles the design. It approves
  neither this spec nor a merge.
- Offered the app's key in a private file in the site's folder or in the keychain: "1, assuming that's reasonable
  security practice." Section 15 holds what the vendors say about that practice.
- Standing, 2026-11-17: "build straight to the target". Standing, 2026-11-08: "I'm looking for a polished, clean,
  and beautiful codebase", with "any over-engineering or duplication removed".
- Standing, 2026-11-09 (`cairn-proving-setup`): a proving round tests a dev snapshot on the `gate` tag, never an rc.
- The test-account rule, which binds every task: "Never use the `glw907` account for tests, never touch the
  Cloudflare Workers and Pages GitHub App installation on `glw907-test`, and never defeat a bot or Turnstile
  challenge."

Sources read: the brief (`2026-12-25-setup-live-spec-brief.md`), the running chain's spec and research
(`2026-12-24-setup-screens-spec.md`, `2026-12-24-setup-screens-research.md`), the two readers' hand-backs, the
trial scripts, `src/lib/cli/**`, `src/lib/scaffold/**`, `src/lib/github/**`, `src/lib/auth/crypto.ts`,
`migrations/`, `scripts/gate/**`, the `cf` 1.4.0 package and its help text, `BACKLOG.md`, and the stale pages under
`docs/admin/`.

## 2. The brief's claims, checked

| Claim | Finding |
| --- | --- |
| `cf` is pinned at `package.json:304` | **Read.** Line 305. Also `src/lib/scaffold/owner.ts:422` and `examples/showcase/package.json:47`. |
| `child.ts:12-26` withholds the token names | **Read.** Thirteen names, in `WITHHELD`. A second copy is in `packages/cairn-cms-dev/src/media-seed/child.ts`, and `src/tests/unit/cli-child.test.ts` compares them. |
| `welcome.ts:8-13` says Accounts before Review | **Read.** `STAGES` is Site, Accounts, Review, Build. The order stays. The Accounts and Build sentences change (section 8). |
| `state.ts` saves inputs once and refuses a changed value | **Read.** `saveInputs(root, inputs)` at `run.ts:45`. The schema is closed. |
| The key file is `.cairn/app-key.pem` | **Departure.** `cf deploy` takes a secret only from a secrets file or the environment (**Read**, help text). A `.pem` would need a second file for the deploy. The file is `.cairn/app-key.json` (section 5). |
| The live run needs one Cloudflare approval | **Departure.** Setup signs out at the finish, and the gate's sweep doesn't remove the email subdomain, `_dmarc.<host>`, or the deploy token. Removal needs a second approval at the same sitting (section 10, `live-run`). |
| The first task takes the `cf` bump | **Departure.** `live-cf-run` takes it, since that task also moves `cf` to `dependencies`. One dependency change lands in one place. |
| The first task adds the credential folders to the path map | **Departure.** The path map is under `.claude/**`, which is Ask-only. The workstation's merge script also keeps its Ask-only list equal to that map (section 11). With the folders in the map from the start, every credential task would wait for Geoff's merge. `live-paths` is its own task, after the live run, and it is the spec's second question for Geoff. |
| The live task installs the engine without a publish | **Departure.** GitHub's first workflow run installs the engine from npm (`generated.ts`, `npm ci --ignore-scripts`). A local copy can't prove the push. The live run uses a dev snapshot on the `gate` tag (section 10). |
| #807 needs work | **Read.** Done in both halves: `manifest.ts:40` runs `npm exec --no -- cairn manifest`, and `setup-copies.test.ts:210` holds 'setup makes a Survey blog that builds and passes cairn doctor'. |
| #811 is done at `write-files.ts:51` | **Read.** Yes. |
| #792's code half is at `child.ts:21` | **Read.** Yes: `GITHUB_APP_PRIVATE_KEY_B64` is withheld. The docs half is this round's. |
| #553 (port 49152) is stale | **Read.** The loopback server binds port 0. The docs still name the port (section 12). |
| Route acceptance item 4 says the token covers Workers, D1, and R2 | **Measured.** A deploy needs Workers Scripts Write and D1 Write only. The round takes the narrower pair. |

## 3. Measured against the providers

Every item here is **Measured** by the brainstorming session. No task repeats one against a real account except
`live-run`.

### Cloudflare

- C1. `cf auth create <profile> --no-browser --scopes account:read user:read zone:read
  account_api_tokens:create workers_scripts:write workers_routes:write d1:write workers-r2.write dns_records:edit
  email_sending:write` prints a link and an eight-character code that is good for five minutes. A timeout exits 1.
  The access lasts one hour.
- C2. The API token switch on Cloudflare's approval page starts off. Geoff missed it twice, and `cf` gave no
  warning. `cf auth scopes --all` shows what was granted.
- C3. `cf auth whoami --json` returns `authenticated`, `authSource`, `tokenValid`, `email`, `accounts`,
  `profile`, `scopes`, and `expiresAt`.
- C4. The session created a D1 database, an R2 bucket, and a new Worker with `cf deploy --prebuilt
  --secrets-file <file>`. A `domains` key in `cloudflare.config.ts` attached the custom domain. A deploy with a
  declared secret unset is refused. A later deploy without the file keeps the secret and the domain.
- C5. `cf accounts tokens create --name <n> --expires-on <t> --policies <json>` created a token. A policy
  that names one Worker is refused with 400, code 1001. The permission groups are Workers Scripts Write
  `e086da7e2179491d91ee5f35b3ca210a` and D1 Write `09b2857d1c31407795e75e3fed8617a1`, on the resource
  `com.cloudflare.api.account.<id>`.
- C6. That token alone, with an empty home folder and no account id, applied all five files in `migrations/`,
  returned `[]` on a second run, and redeployed the existing Worker. In the first sitting a token with Workers
  Scripts Write alone also made a first deploy.
- C7. After the access expired, two `cf` calls at once under the profile both exited 0, and so did a third.
  The sign-in renewed itself.
- C8. After `cf auth delete <profile>`, the deploy token still listed Workers and databases.
- C9. After the deploy, `dig` to the zone's own nameserver returned no address though the record existed. The
  replies carried `ra` and no `aa`. `https://1.1.1.1/dns-query` returned the address at once, and the site
  answered. The time from deploy to HTTPS wasn't measured.
- C10. `cf email-sending subdomains create --name <host> --zone <zone>` turned on email with the return path
  `cf-bounce.<host>`. It made three MX records, a DKIM record, an SPF record, and a DMARC record. Sending was
  refused with 400, code 10202 `email.sending.error.email.invalid`, then accepted 71 seconds after onboarding, on
  try 11. The mail reached an outside mailbox in seconds with DKIM and SPF passing.
- C11. `cf email-sending subdomains delete` removed every record but `_dmarc.<host>`. An undo must delete that
  record too.
- C12. `cf d1 query <id> --sql` reads and writes rows.
- C13. The owner needs the Super Administrator role or the API Token Provisioning role.

### GitHub

- G1. `https://github.com/new?name=<n>&visibility=private` opens with both fields filled.
- G2. A user token can't create a repository before an install (403).
- G3. The manifest needs `hook_attributes.url`. With the permissions `contents`, `workflows`, and `secrets`
  write and `metadata` read, the conversion returns the app's owner id, its slug, and its key.
- G4. The install redirects to `setup_url` with `installation_id` and `setup_action`. A JWT lists the
  installations and each one's `repository_selection`.
- G5. An installation token limited by `repository_ids` lasted 60 minutes and covered only that repository.
- G6. In a wholly empty repository the git data API answers 409, "Git Repository is empty." Storing an Actions
  secret returns 201 before any push. A `git push` that carried a workflow file worked with the token passed by
  environment and nothing in `.git/config`. The push started the workflow, which read the secret and passed in
  about 17 seconds.
- G7. Reading workflow runs needs `actions: read` (403 without it), so the manifest adds it.
- G8. With an install on all repositories, the preselect page says "already installed as suggested". Deleting
  the install with the JWT returned 204. Then
  `/apps/<slug>/installations/new/permissions?suggested_target_id=<owner id>&repository_ids[]=<repo id>` opened
  with the repository selected and the button "Approve & Install".

### Not measured

Each is an assumption, and the spec's "Mechanisms and assumptions" names the task that meets it first.

- A member without the role of C13. Several Cloudflare accounts. `cf auth create` with no keyring. An address that
  already has a record. Anything on macOS or Windows.
- Known from help text only (**Read**): `cf zones list`, `cf dns records list`, `cf accounts tokens verify` and
  `list`, `whoami` under a supplied token, `cf auth create` over an existing profile ("Create or re-authenticate a
  named auth profile"), `cf d1 query --params`, the JSON form of `--secrets-file`, a token created with no
  `--expires-on`, and a read of an existing Worker, database, or bucket by name.

### The trial's commands

The trial ran `cf` under `env -i` with `HOME`, `PATH`, `DBUS_SESSION_BUS_ADDRESS`, `XDG_RUNTIME_DIR`,
`CF_SEND_TELEMETRY=false`, `DO_NOT_TRACK=1`, `CLOUDFLARE_AUTH_USE_KEYRING=true`, and `--profile <P>`. With a token
alone it ran `env -i HOME=<empty> PATH CI=1 CF_SEND_TELEMETRY=false CLOUDFLARE_API_TOKEN=<value> cf ...`.

```text
cf auth scopes --all
cf auth whoami --json
cf d1 create --name <n>                       # the result has uuid
cf r2 buckets create --name <n>
cf email-sending subdomains create --name <host> --zone <zone>
cf build
cf d1 migrations apply <id> --dir <migrations>
cf deploy --prebuilt --secrets-file key.env
cf accounts tokens create --name <n> --expires-on <ISO> --policies '[{"effect":"allow","permission_groups":[{"id":"e086da7e2179491d91ee5f35b3ca210a"},{"id":"09b2857d1c31407795e75e3fed8617a1"}],"resources":{"com.cloudflare.api.account.<id>":"*"}}]'
                                              # the result has value and id
cf email-sending send --from-address no-reply@<host> --to-address <addr> --subject ... --text ...
cf d1 query <id> --sql "..."
# removal
cf email-sending subdomains list --zone <zone>
cf email-sending subdomains delete <tag|id> --zone <zone> --force
cf accounts tokens delete <id> --force
cf workers delete <name> --force
cf d1 delete <id> --force
cf r2 buckets delete <name> --force
cf auth delete <profile>
cf auth list
```

The trial's `cloudflare.config.ts` put the domain beside the Worker's name:
`worker: { name, entrypoint, compatibilityDate, workersDev: false, previewUrls: false, domains: ['<host>'], env }`.

The GitHub trial, in order:

```text
http.createServer on port 0 at 127.0.0.1                  # base = http://127.0.0.1:<port>
manifest = { name, url, redirect_url: base + '/manifest', setup_url: base + '/installed',
  hook_attributes: { url, active: false }, public: false,
  default_permissions: { contents: 'write', workflows: 'write', secrets: 'write', metadata: 'read' },
  default_events: [] }
a local page posts the manifest as a form field to https://github.com/settings/apps/new?state=x
POST https://api.github.com/app-manifests/<code>/conversions      # no authorization header
JWT: RS256, { iat: now - 60, exp: now + 540, iss: client_id }
GET  /app/installations                                             # with the JWT
POST /app/installations/<id>/access_tokens  { repository_ids: [repo.id] }
GET  /installation/repositories                                     # with the token
GET  /repos/<full>/actions/secrets/public-key
PUT  /repos/<full>/actions/secrets/<NAME>  { encrypted_value, key_id }   # sodium.crypto_box_seal(value, key)
git push https://github.com/<full>.git main:main
  env: GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1 GIT_TERMINAL_PROMPT=0
       GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=http.https://github.com/.extraheader
       GIT_CONFIG_VALUE_0='AUTHORIZATION: basic ' + base64('x-access-token:' + token)
GET  /repos/<full>/actions/runs
DELETE /app/installations/<id>                                      # with the JWT
headers: accept: application/vnd.github+json, x-github-api-version: 2022-11-28; AbortSignal.timeout(15000)
```

## 4. Probes run for this spec

**Ran**, in a clone at the SHA under `$HOME/.cache/cairn-tmp`, after `npm ci`, the showcase's `npm ci`,
`svelte-kit sync`, and `npm run package`. The clone is removed.

| Command | Prints today |
| --- | --- |
| `node dist/cli/bin.js --help \| grep -ciE '^ +new '` | `0` |
| `node dist/cli/bin.js new --help; echo $?` | `cairn: unknown command 'new'`, then `2` |
| `grep -c "src/lib/cli/" .claude/skills/cairn-build/SKILL.md` | `0` |
| `grep -c '"cf": "1.2.0"' package.json examples/showcase/package.json` | `1` for each |
| `grep -c "cf: '1.2.0'" src/lib/scaffold/owner.ts` | `1` |
| `ls docs/decisions \| grep -cE '^00(2[89]\|3[0-6])-'` | `0` |
| `grep -n "scope-verdict-setup-token" docs/internal/engine-rulings.md` | line 558 |
| `grep -c "^  'setup\." src/lib/diagnostics/conditions.ts` | `4` |
| `grep -c "toHaveLength(53)" src/tests/unit/conditions.test.ts` | `1` |
| `grep -c "CLOUDFLARE_AUTH" src/lib/cli/site/child.ts packages/cairn-cms-dev/src/media-seed/child.ts` | `0` for each |
| `grep -c "domains" src/lib/scaffold/cloudflare.ts` | `0` |
| `grep -c "libsodium" package.json` | `0` |
| `grep -c 'setup/\*\*' knip.jsonc` | `0` |
| `grep -c "Accounts" src/lib/cli/term/welcome.ts` | `1` |
| `npx vitest run --project unit <a test file that doesn't exist>` | "No test files found, exiting with code 1" |
| `npm run check:dead-code && npm run check:layers && npm run check:errors` | each `OK`, exit 0 |

Four probes tested a mechanism the tasks lean on.

- A condition that nothing throws yet passes the checks. A new `setup.*` entry was added to `conditions.ts` with
  no code that throws it, and the count in `conditions.test.ts` was raised by one. `npm run check:errors` and
  `npm run check:dead-code` printed `OK`, and the test file passed (23 tests). So the first task can register every
  condition, and later tasks don't share that file.
- `cf` can be a runtime dependency. With `cf` moved from `devDependencies` to `dependencies` and a probe module
  that resolves it, `npm run check:package` and `npm run check:layers` printed `OK`. `npm run check:dead-code`
  failed while the module used `createRequire(import.meta.url).resolve('cf/package.json')` ("nothing in
  production reaches it") and printed `OK` with `import.meta.resolve('cf/package.json')`. `cf` 1.2.0 exports
  `./package.json`, and the call resolved to `node_modules/cf/package.json` under Node.
- One knip entry covers files that no command reaches yet. A new file `src/lib/cli/setup/cloudflare/probe.ts` with
  one export failed `check:dead-code` ("nothing in production reaches it"). After the entry
  `"src/lib/cli/setup/**/*.ts!"` was added to `knip.jsonc`, the check printed `OK`. So provider tasks can land side
  by side without a shared index file.
- The rewritten ledger entry of section 9 passes the format check. `npm run check:rulings-format` prints
  `check-rulings-format: 66 entries` and `OK` today, and printed the same with the new entry in place of the one
  at line 558.

`src/tests/unit/cli-dist-spawn.test.ts` reads the command names from `src/tests/fixtures/cli-help/root.txt` and
checks one help file for each (**Read**). A command that is in the table and absent from the root help needs no
help file, which is how `new` stays unlisted until the live run has passed.

The docs gate (`npm run check:docs-gate`) is thirteen checks of the pages themselves (**Read**,
`scripts/checks/registry.mjs`). No check compares a source change with a page, so a task under `src/lib/cli/**`
doesn't trip it. The rule in `.claude/rules/docs-with-code.md` still binds each session: it searches the pages and
shows the command.

## 5. The run, step by step

### What the owner sees, in order

Welcome, the questions, the Cloudflare sign-in, the account choice when there are several, the domain and address,
Review, then Progress to the end, then the finished screen. Review comes before anything is created and before any
GitHub page opens. Nothing before Review writes outside the site's folder, except the Cloudflare sign-in itself.

### The step table

Progress shows twelve rows. Each row is one or more steps, and each step has a `done` read and a `run`, as record
0022 has it. `done` reads the provider or the folder, and uses the run file only for an id it can't look up.

| Row | Step ids | `done` reads | `run` does |
| --- | --- | --- | --- |
| Create the database, storage bucket, and email | `database`, `bucket`, `email` | the database, bucket, or sending subdomain by name | `cf d1 create`, `cf r2 buckets create`, `cf email-sending subdomains create`; records the database id |
| Create the repository and the GitHub App | `app` | the run file has the app's id and the key file exists | serves the local page, takes the manifest redirect, converts the code, records the ids, writes the key file |
| Install the app on the repository | `app-install` | a JWT lists one installation, on selected repositories, holding one empty repository | waits for the install redirect, checks it, repairs it, records the installation and repository |
| Write the site files | `write-files`, `install`, `manifest`, `write-config`, `commit` | as today (`run.ts`) | as today, after `saveInputs` |
| Build the site | `build` | `.svelte-kit/cloudflare` is newer than the commit | `cf build` |
| Set up the database tables | `migrate` | `cf d1 migrations apply` reports nothing to apply | applies `node_modules/@glw907/cairn-cms/migrations` to the remote database by id |
| Deploy the site | `deploy` | the Worker exists and the run file records its first deploy | `cf deploy --prebuilt --secrets-file .cairn/app-key.json` |
| Connect your address | `https` | the address answers over HTTPS | looks the host up over HTTPS, dials it, waits up to 15 minutes |
| Store the deploy token in GitHub | `deploy-token` | the run file says the secret was stored, and the token exists | deletes a token it made and lost, creates one, seals it, stores the secret |
| Push the site to GitHub | `push`, `workflow` | the remote branch holds `HEAD`; a workflow run for `HEAD` has finished | pushes with isolated git; waits up to 10 minutes for the run |
| Create your sign-in | `owner` | the run file has a sign-in the site hasn't used and that hasn't expired | writes the owner row and a sign-in row, sends the first mail |
| Finish | `cleanup` | the key file is gone and the profile is deleted | deletes the key file, runs `cf auth delete cairn-setup` |

The local package step already has the id `install` (`install.ts:37`), so the GitHub step is `app-install`. The
step ids are the vocabulary of this round only. The event schema
`schema/cairn-setup-event.schema.json` belongs to the second spec, and no task here changes it.

The runner's loop in `run.ts` moves to `step.ts` as `runSteps(steps, context, { signal, onStep })`, and `runSetup`
keeps its contract by calling it. The flow calls it three times: the account steps, `runSetup`, and the deploy
steps. The account and deploy steps take a wider context, `LiveContext`: `root`, `step`, the run file, the `cf`
runner, the GitHub client, `report` for events, the signal, and the endpoints. `runSetup`'s five steps keep
`SetupContext`.

### Names

`src/lib/cli/setup/names.ts` derives every name from the site name. The slug is the name in lower case with each
run of characters outside `a-z0-9` turned into one hyphen and the ends trimmed, at most 40 characters. The
repository and the Worker take the slug. The database is `<slug>-auth` and the bucket `<slug>-media`. The app is
`cairn-<slug>`, or the slug alone when it starts with `cairn-` (#463), cut to GitHub's 34 characters. The deploy
token is `cairn-deploy-<slug>`. The folder is the current directory: the owner runs `npx cairn new` in a folder
that holds only npm's files for the engine, which `write-files.ts` already accepts (`isLauncherPackage`).

Setup doesn't add a suffix to a taken name, as the old design did. In a run with no saved answers it reads the
Worker, the database, and the bucket by name before Review. When one exists, setup stops with `setup.name-taken`
and nothing is created. After Review the run file holds the answers, and from then on a step's `done` takes a
resource of the planned name as the run's own. A run killed between a create and its record therefore continues,
which also settles #395. The repository's name is the owner's to change on GitHub's page, and setup uses whichever
empty repository the install names.

### The run file

`.cairn/run.json` holds what a run learns. It holds no secret. `src/lib/cli/setup/run-file.ts` is its one reader
and writer, with a closed schema and an atomic write (a temporary file, then a rename).

```text
answers        the Review's answers: site name, kind, theme, theme options, AI posture, address, sign-in email
cloudflare     accountId, accountName, zoneId, zoneName, databaseId, deployed (true after the first deploy)
github         appId, appSlug, clientId, ownerId, ownerLogin, installationId, repositoryId, repositoryName
deployToken    id, stored (true after the secret is in GitHub)
signIn         expiresAt
attention      a list of ids: workflow-failed, workflow-slow, mail-refused, sign-out-failed, key-file-kept
leftBehind     a list of { kind, name, link } for anything a stopped or repaired run can't remove itself
```

`.cairn/setup.json` (record 0022) is saved once, after the install check, since the site record needs `appId`,
`installationId`, and the database id (`src/lib/site/record.ts:18-40`, `scaffold/cloudflare.ts`). The author of
the first commit is the GitHub account that owns the app: name `<ownerLogin>`, email
`<ownerId>+<ownerLogin>@users.noreply.github.com` (**Cited**, section 15).

### The key file

`.cairn/app-key.json` holds one key: `{"GITHUB_APP_PRIVATE_KEY_B64": "<base64 of the PEM>"}`. Setup reads it to
sign each JWT and hands the same path to `cf deploy --prebuilt --secrets-file`. JSON avoids the `$` expansion
that `cf` applies to a dotenv file (**Read**, help text). The JSON form itself is unmeasured: the trial used a
dotenv file.

`src/lib/cli/setup/key-file.ts` is its one reader and writer. Each rule has a test in `live-state`.

1. `.cairn/` is created with mode 0700, and a looser mode on an existing one is narrowed before any write.
2. `.cairn/.gitignore` holding `*` is written first. The generated root `.gitignore` also ignores `/.cairn/`.
3. The key file is created in one call with `O_CREAT | O_EXCL` and mode 0600, so it is never wide and then
   narrowed, and a symbolic link or any file already at the path is refused with `setup.key-file-refused`.
4. A read refuses a symbolic link, a file that isn't the owner's, and a mode wider than 0600.
5. The commit step runs `git check-ignore -q .cairn/app-key.json` before it commits, and stops with
   `setup.key-file-refused` when git doesn't ignore the path. The commit also adds only the paths setup wrote (`commit.ts`, by a path list), so the key
   can't be added by a wildcard.
6. The key never reaches output, an event, or an error. The scrubber holds the PEM and its base64 form.
7. The `cleanup` step deletes the file, and the finished screen says so. A stopped run's screen names the file
   while it exists and says how to continue or remove it.

Deleting the file doesn't revoke the key, since the Worker holds the same key as its secret. The finished screen
and `docs/admin/rotate-the-github-app-key.md` say so. On Windows a mode has no effect and the user folder's access
list applies, which record 0032 states. The key reaches one repository with contents, workflows, and secrets
write, and the file lives for minutes.

The app's ids are written to the run file before the key file. A run that dies between the two has ids and no
key. The next run sees that and stops with `setup.app-key-lost`: it moves the app to `leftBehind`, clears the ids,
and tells the owner to delete the app at `https://github.com/settings/apps/<slug>/advanced` and run setup again.

### Where credentials come from

`src/lib/cli/setup/cloudflare/run.ts` is the one module that starts `cf`. It resolves the engine's own copy with
`import.meta.resolve('cf/package.json')`, reads the package's `bin`, and runs it with `process.execPath`. **Ran:**
with `cf` moved to `dependencies`, `npm run check:package` passes, and `npm run check:dead-code` passes with
that call and fails with `createRequire(...).resolve`, which knip doesn't read as a use of the package. The
engine's copy exists in the launcher folder before the site has its own `node_modules`, because `cf` moves from
the engine's `devDependencies` to `dependencies` at an exact version. A test holds the site's pin
in `owner.ts` equal to the engine's. The alternative, `npm exec --yes cf@<pin>`, downloads a program at run time
and then hands it the owner's session, so it is rejected.

The runner takes a credential source and builds the child's environment from the withheld base (`child.ts`):

- `profile`: adds `CLOUDFLARE_AUTH_USE_KEYRING=true` and passes `--profile cairn-setup`.
- `token`: adds `CLOUDFLARE_API_TOKEN=<the supplied token>` and no profile. The source is `token` when
  `CAIRN_CF_SETUP_TOKEN` is set in setup's own environment.

Both add `CF_SEND_TELEMETRY=false` and `DO_NOT_TRACK=1`. `WITHHELD` gains `CLOUDFLARE_AUTH_USE_KEYRING`,
`CLOUDFLARE_AUTH_PROFILE`, `CLOUDFLARE_API_BASE_URL`, `CF_API_BASE_URL`, `CLOUDFLARE_API_HEADERS`,
`CLOUDFLARE_ACCOUNT_ID`, and `CLOUDFLARE_ZONE_ID`, in both copies. A shell that held a base URL would send the
session to another host, and one that held an account id would aim setup at another account. The runner passes
the account id itself, by `CLOUDFLARE_ACCOUNT_ID`, once the owner has chosen one.

The runner asks for JSON wherever `cf` offers it, parses it, and checks its shape. It passes every line of output
and every error through a scrubber function that its caller hands it, so it doesn't import the scrubber.

### Endpoints and stand-ins

Production reaches the real services through one `endpoints` value that defaults in `src/lib/cli/setup/flow.ts`:
the path of the `cf` binary, GitHub's API origin, GitHub's web origin, the git remote's base, and the lookup
service's URL. Only a test passes another value. No environment variable and no flag sets it, since either would
let a hostile shell redirect a credential.

- Cloudflare's stand-in is `src/tests/unit/_fake-cf.mjs`, a program that runs in place of `cf`. It reads a
  scenario file whose path a test puts in the child's environment: a list of `{ match, stdout, stderr, exit }`,
  where `match` is a prefix of the arguments. It appends each call's arguments and environment to a log file. A
  task that needs a new reply adds a scenario in its own test and never edits the program.
- GitHub's stand-in is `src/tests/unit/_fake-github.ts`, a loopback server. Each test passes its routes, and the
  server records each request's method, path, headers, and body.
- The flow runs in one process with both stand-ins, a fake terminal (`_fake-terminal.ts`), and a temporary folder.

### Transport

`src/lib/cli/setup/http.ts` is the one HTTP client. A client is bound to one origin and refuses any other. Each
request has a 15-second limit joined with the run's signal, and `redirect: 'error'`, so no redirect is followed. A
body is parsed as JSON and its shape checked before use. `src/lib/cli/setup/scrub.ts` keeps a set of secrets and
returns text with each one removed: the whole value, any run of eight or more of its characters, its base64 and
base64url forms, and its URL-encoded form. Every output path calls it: events, errors, `cf` output, git output,
and the local page. It holds the supplied token, the deploy token, each installation token, the PEM, and the
sign-in token.

Who is trusted, for every credential task: the owner at the terminal, the engine's own code, the pinned `cf`, and
the system keychain. Not trusted: what a redirect carries (the code, the installation id, the state), a provider's
response body, the shell's environment, the folder's and the user's git config, the network path, and any other
program that can reach the loopback port.

## 6. Cloudflare, call by call

- **Sign-in.** `cf auth create cairn-setup --no-browser --scopes <the ten of C1>`. Setup reads the link and the
  code from the child's output, shows them, opens the link, and waits for the child to exit. Exit 1 after five
  minutes means the code expired, and the screen offers a new one. After a success, `cf auth whoami --json` must
  list `account_api_tokens:create` among `scopes`. When it doesn't, the switch of C2 was off: the screen says so,
  and Enter runs `cf auth create` again over the same profile. On a rerun, `whoami` decides whether the sign-in
  screen shows at all.
- **No keyring.** In keyring mode `cf` errors when it can reach no keyring. Setup stops with `setup.no-keyring`
  and never retries without the variable, since `cf` would then write the sign-in to a plain file. The error's
  text is unmeasured, so the task treats any exit that is neither success nor the timeout as
  `setup.sign-in-failed` with `cf`'s scrubbed message, and adds the keyring sentence when the message names a
  keyring.
- **A supplied token.** `cf accounts tokens verify` and `whoami` run first, with the token source. The token must
  be valid and must let setup read zones and create an account token. A failure is `setup.token-rejected`, raised
  before anything is created (#422). The sign-in screen is skipped. The Sign-in email row starts with whatever
  `whoami` returns and may be empty, and Review won't continue without one.
- **Accounts and domains.** `whoami`'s `accounts` gives the list. One account is taken without a question.
  `cf zones list` gives the active domains of the chosen account. None is `setup.no-domain`, and the last screen
  says nothing was created.
- **The address.** The owner types the address on the domain screen, with the domain itself as the default. It
  must be the domain or end with `.<domain>`. `cf dns records list --zone <zone> --name <host>` must return no A,
  AAAA, or CNAME record. One is `setup.address-in-use`, shown on the screen, and the owner chooses again.
- **Names.** Before Review: the Worker, the database, and the bucket are read by name (section 5).
- **Resources.** `cf d1 create --name <slug>-auth` (the result's `uuid`), `cf r2 buckets create --name
  <slug>-media`, `cf email-sending subdomains create --name <host> --zone <zone>`. Each `done` lists by name
  first, so a rerun creates nothing twice.
- **Build, migrate, deploy.** `cf build`, then `cf d1 migrations apply <id> --dir
  node_modules/@glw907/cairn-cms/migrations`, then `cf deploy --prebuilt --secrets-file .cairn/app-key.json`, each
  in the site's folder with the runner's environment. `cloudflareConfig` (`src/lib/scaffold/cloudflare.ts`) gains
  `domains: ['<host>']` beside `workersDev: false` when the record's public origin names the owner's own domain.
- **The HTTPS wait.** `GET https://1.1.1.1/dns-query?name=<host>&type=A` with `accept: application/dns-json`
  (**Cited**), and the same for `AAAA`. For each address, setup opens a TLS connection to it on port 443 with the
  host as the server name and certificate checks on, and sends one `GET /`. Any HTTP reply means the address
  answers. It tries every 5 seconds for 15 minutes, then stops with `setup.https-timeout`, and a rerun waits
  again. When the lookup service can't be reached, setup uses the system resolver and the waiting row says the
  wait can be up to 30 minutes longer, since a resolver may have cached "no such name" for 1,800 seconds (#470).
- **The deploy token.** `cf accounts tokens create --name cairn-deploy-<slug> --policies <the JSON of C5>`, with
  no expiry. The step first deletes a token it recorded and never stored, by id, and any token of that name, found
  by `cf accounts tokens list`. It records the new id before it stores the secret. A refusal for lack of role is
  `setup.token-role-missing` (C13).
- **The owner's sign-in.** After the address answers, two statements through `cf d1 query <id> --sql <text>
  --params <values>`: an `editor` row (`email`, `display_name`, `role` `owner`, `created_at`) written with
  `INSERT OR IGNORE`, and a `magic_token` row (`token_hash`, `email`, `expires_at`, `created_at`) with `nonce_hash`
  left null. The token comes from `generateToken()` and the digest from `hashToken()` in `src/lib/auth/crypto.ts`,
  and `expires_at` is now plus `TOKEN_TTL_MS`, 10 minutes. An unbound row stays confirmable
  (`auth-routes.ts:387-410`). The link is `<origin>/admin/auth/confirm?token=<token>`. Setup shows it on the
  finished screen and opens it. A rerun writes a new row.
- **The first mail.** `cf email-sending send --from-address no-reply@<host> --to-address <sign-in email>` with a
  short subject and the address of the admin. A refusal with code 10202, 10203, or 10204 is retried every 10
  seconds for 3 minutes (C10 measured 71 seconds). A mail that is still refused adds `mail-refused` to
  `attention` and doesn't fail setup, since the owner signs in by the link.
- **Sign-out.** `cf auth delete cairn-setup`. A failure adds `sign-out-failed` to `attention`. Under a supplied
  token there is no profile and nothing to delete.

## 7. GitHub, call by call

- **The loopback server.** `http.createServer` on port 0 at `127.0.0.1`. It serves four pages and holds no
  secret. It starts with the `app` step and closes when the install is accepted, when the run stops, or after 15
  minutes without the awaited redirect (`setup.approval-timed-out`, which a rerun continues).
- **The local page.** GitHub's app form must be posted from a web page, so setup serves one. `/` lists the three
  approvals. A link opens `https://github.com/new?name=<slug>&visibility=private` in a new tab. A button posts
  the manifest to `https://github.com/settings/apps/new?state=<state>`. The state is 32 random bytes in
  base64url, made for this run and compared in constant time. A redirect whose state doesn't match gets a 400 page
  and changes nothing.
- **The manifest.** `{ name, url: <origin>, redirect_url: base + '/manifest', setup_url: base + '/installed',
  hook_attributes: { url: <origin> + '/hook', active: false }, public: false, default_permissions: { contents:
  'write', workflows: 'write', secrets: 'write', actions: 'read', metadata: 'read' }, default_events: [] }`. It has
  no `callback_urls` and no `request_oauth_on_install`.
- **The conversion.** `POST /app-manifests/<code>/conversions` returns the app's `id`, `slug`, `client_id`,
  `owner`, and `pem`, with a `client_secret` and a `webhook_secret` that setup drops at once. When the name was
  taken, the owner renamed the app on GitHub's page, and setup uses the returned slug. The browser is then sent
  to `https://github.com/apps/<slug>/installations/new`.
- **The JWT.** `appJwt(appId, pem)` from `src/lib/github/` signs it. A task imports that folder and never changes
  it, since it is Ask-only.
- **The install check.** The redirect's `installation_id` is a claim. Setup lists `GET /app/installations` with
  the JWT and accepts exactly one installation whose account is the app's owner and whose `repository_selection`
  is `selected`. It then takes a token for that installation and reads `GET /installation/repositories`. It
  accepts exactly one repository, owned by the app's owner, whose git data API answers 409 "Git Repository is
  empty." (G6). The repository's name may differ from the slug, and setup then says which one it is using.
- **The repair.** An install on all repositories, on more than one, or on a repository with files is deleted with
  `DELETE /app/installations/<id>` and the JWT (G8). Before it deletes a wide install, setup reads
  `GET /repos/<owner>/<slug>` with that install's token to learn the planned repository's id. The local page then
  says what happened and links to the preselect page of G8, or to GitHub's new-repository page when the
  repository doesn't exist. After three repairs setup stops with `setup.install-refused`. An organization's
  repository can't be chosen, since the app is private to the owner's account, and the docs say so.
- **The token.** `POST /app/installations/<id>/access_tokens` with `{ repository_ids: [<id>] }`. It lasts 60
  minutes and stays in memory. A step that needs one after 50 minutes takes another.
- **The secret.** `GET /repos/<full>/actions/secrets/public-key`, then `crypto_box_seal` from
  `libsodium-wrappers`, then `PUT /repos/<full>/actions/secrets/CLOUDFLARE_API_TOKEN` with `{ encrypted_value,
  key_id }`. The name is the one the generated workflow reads (`generated.ts:296`).
- **The push.** `git push https://github.com/<full>.git <branch>:<branch>` with the environment of section 3: the
  global and system config off, the prompt off, and the token in `GIT_CONFIG_VALUE_0`. The push is the one git
  call that carries a token, and it lives in `github/push.ts`. `buildChildEnv` in `child.ts` also drops every
  inherited name that starts with `GIT_`, so a shell can't aim any of setup's git calls elsewhere (#397).
  Nothing is written to `.git/config`, and no remote is added with a credential. After the push, setup sets
  `origin` to the plain HTTPS address.
- **The workflow wait.** `GET /repos/<full>/actions/runs?head_sha=<sha>` every 10 seconds for 10 minutes. A run
  that concludes with anything but `success` adds `workflow-failed` to `attention`, with the run's link. A run
  that hasn't finished adds `workflow-slow`. Neither stops setup: the site is already live from the first deploy.

The sealed box needs one dependency. Node's crypto has X25519 and no XSalsa20 or BLAKE2b nonce derivation that
matches libsodium's sealed box (checked on Node 26 in the spec's first session). The choices read on npm on 2026-12-25:

| Package | Size, unpacked | Upkeep | Verdict |
| --- | --- | --- | --- |
| `libsodium-wrappers` 0.9.0 | 587,353 bytes, plus `libsodium` 1,413,323 | published 2026-12-22, ISC | picked: GitHub's guide names it (**Cited**) |
| `tweetnacl` 1.0.3 with `blakejs` 1.2.1, or `tweetnacl-sealedbox-js` 1.2.0 | smaller | last published years ago | two packages and hand assembly of the nonce |
| `tweetsodium` | small | deprecated by GitHub | no |
| `@noble/curves` with `@noble/ciphers` and `@noble/hashes` | small | current | the box is assembled by hand, which is the part a reviewer can't check quickly |

It is a runtime dependency of the engine, loaded only by the module that seals the secret, by a dynamic import, so
no site bundle carries it.

## 8. The copy

The voice is the one in the running chain's research 7: Microsoft's UI-text voice, plain and restrained. A task
that needs a string this section lacks writes it in the same voice and lists it in its pull request. Words in
braces are filled in.

### The page

Round `setup-format` built the page every screen shares, and its research file
(`docs/internal/plans/2026-12-26-setup-format-research.md`, sections 1, 5, and 6) holds the rules. In short: a
title in capitals with the place at the right end of its row, and never the site's name in it; the stage line
under it; a section heading in Title Case; a muted label and a value at one column; a callout with a mark in
the margin, amber for what needs the owner and red for a failure or a refused answer; a link on a line of its
own, clickable; a sign-in code or a command as a code span; and a key line with three spaces between keys. The
mocks in `~/.local/state/cairn-setup-screens/mocks` bind layout, marks, and color for every screen of this
round, and this section binds the words. Where a mock is wrong, that research file's section 6 says so.

The account, the domain, and the address are one sequence on `runSequence`. Esc goes back one choice and stops
at the first choice after the sign-in. A choice that wasn't asked is skipped going back. The key line of a
choice is `↑↓ choose   Enter continue   Esc back   Ctrl+C stop`, without `Esc back` on the first. A list longer
than its room scrolls, with `↑ n more` and `↓ n more`. The sign-in link and the link of a waiting step are
clickable links, and the sign-in code and each command are code spans. A waiting step's sentence and the notice
about old records each sit in a callout with the amber mark.

### Welcome

`STAGES` in `welcome.ts` becomes:

- Site: "Name the site and choose its look."
- Accounts: "Sign in to Cloudflare and choose a domain."
- Review: "Check every setting."
- Build: "Approve three GitHub pages. Setup creates the site and runs the first deploy."

When old wizard records exist (#408), Welcome adds: "Setup found {n} records from an earlier version of cairn in
{folder}. They hold secrets. Setup deletes them when you continue." Pressing Enter is the confirmation. Setup looks
in the folder `CAIRN_STATE_DIR` names, else `~/.config/cairn/sites`, else `cairn/sites` under the platform's
config folder (`docs/admin/credentials.md:54`). It deletes each `*.json` file there whole and touches nothing else
in `~/.config/cairn`, where `tripwire.env` also lives.

### Sign in to Cloudflare

Title "SIGN IN TO CLOUDFLARE", with `2 of 4 · Accounts` at the right end of its row.

- "Open this link in your browser and enter the code."
- The link on its own line, then "Code  {code}".
- "On Cloudflare's page, turn on the API tokens switch before you approve. It starts off, and setup needs it to
  create the deploy token."
- "The code expires in {m:ss}."
- Expired: "The code expired. Press Enter for a new one."
- Switch off: "Cloudflare signed you in without permission to create API tokens. Press Enter to sign in again, and
  turn on the API tokens switch before you approve."
- After approval: "Checking what Cloudflare granted."
- Keys: `Enter new code   Ctrl+C stop`. The sign-in has no Esc.

The switch's exact label on Cloudflare's page wasn't recorded. `live-run` reads it and corrects the sentence.

### Account and domain

- Several accounts: title "CHOOSE A CLOUDFLARE ACCOUNT", line "You belong to more than one account. Choose the one
  that holds your domain."
- Domain: title "CHOOSE A DOMAIN", line "These domains are active in {account}." The first row starts selected,
  like every other list in setup (#462). Review is the safeguard, since nothing is created before it.
- Address: label "Address", hint "The site's address. Use the domain itself or a name under it, such as
  www.{domain}."
- In use: "{host} already has a DNS record. Setup doesn't replace a record it didn't make. Choose another address,
  or delete the record in Cloudflare."
- No domain, as the last lines of the run: "Setup stopped. Nothing was created." then "This Cloudflare account has
  no active domain. Add a domain to Cloudflare, wait until it shows Active, then run setup again."

### Review

The account rows are real in this round: Domain, Address, Sign-in email, Repository, Worker, Database, Bucket,
GitHub App, Folder, and a new row, Deploy token, whose value is "All Workers and databases in this account". Only
Sign-in email can be changed: Enter opens the text field, and an address without `@` and a dot after it is refused
with "Enter an email address." The row starts with the Cloudflare account's email. The screen must still fit 24
rows at 60, 80, and 120 columns, and the running chain's fit test holds that.

### Progress

The twelve row labels are in section 5. The stop line is "Run npx cairn new in this folder to continue."

- App: "Waiting for you in the browser. If no page opened, go to {local link}."
- Install: "Waiting for you to install the app on {repository} only."
- The last five minutes of an approval add "{m:ss} left" (#468). The `waiting` event gains two optional fields,
  `link` and `until`.
- Address: "Waiting for {host} to answer. This can take a few minutes." With the system resolver: "Waiting for
  {host} to answer. Setup can't reach its lookup service, so this can take up to 30 minutes longer."
- Workflow: "Waiting for GitHub to finish its first deploy."
- Mail: "Waiting for Cloudflare to accept mail from {host}."
- Another repository: "Setup is using the repository {full name}, the one you installed the app on."

### The local page

Title "Set up GitHub for {site name}". Plain HTML with system fonts, no script, and no outside resource. Every
value is escaped.

1. "Create the repository. Keep the name {slug} and leave it empty, with no README, license, or .gitignore." Link:
   "Create the repository" (opens a new tab).
2. "Create the GitHub App. GitHub shows its name and what it can do." Button: "Create the GitHub App".
3. "Install the app. Choose Only select repositories, then select {slug}."

- Installed: "GitHub is set up. Return to the terminal."
- All repositories: "The app was installed on all repositories. Setup removed that install, because the app
  should reach one repository. Install it again on {repository} only." Link: "Install the app".
- Files: "{repository} already has files, and setup needs an empty repository. Setup removed the install. Create
  an empty repository, then install the app on it."
- No repository yet: "Create the repository first, then install the app on it."
- Wrong state: "This page didn't come from the setup that's running. Close it and return to the terminal."

### Finished, stopped, and resumed

Finished. Title "YOUR SITE IS LIVE". The first row is "Site name  {site name}".

- "Address  https://{host}"
- "Sign in  {link}" then "The link works once, for 10 minutes. Setup opened it in your browser."
- Heading "What Setup Left in Place".
- "Deploy token {name}. It is stored in GitHub as the secret CLOUDFLARE_API_TOKEN. It can change every Worker and
  database in this Cloudflare account. To revoke it, delete it under API tokens in the Cloudflare account."
- "GitHub App {slug}, installed on {repository}. The site saves your edits through it. To remove it, go to
  github.com/settings/apps/{slug}."
- "Setup deleted the app's key file and signed out of Cloudflare. The site keeps its own copy of the key."
- Heading "Needs Attention", only when `attention` or `leftBehind` holds something:
  - "GitHub's first deploy failed. The site is live from this computer's deploy. See {run link}."
  - "GitHub's first deploy is still running. See {run link}."
  - "Cloudflare didn't accept the first mail. Sign in with the link above."
  - "Setup couldn't sign out of Cloudflare. Run npx cf auth delete cairn-setup."
  - "Setup couldn't delete .cairn/app-key.json. Delete the file yourself."
  - "{kind} {name} is no longer used. Remove it at {link}."

Stopped (Ctrl+C or a failed step). After the running chain's "Setup stopped." and the stop line, one function
lists what exists, read from the run file: the database, bucket, email subdomain, Worker, app, install, deploy
token, the Cloudflare sign-in, and the key file, each with a line on how to remove it. For the key file: "The
app's key is in .cairn/app-key.json. Setup needs it to continue. To abandon this site, delete the file and the
app." For the sign-in: "This computer is still signed in to Cloudflare. To sign out, run npx cf auth delete
cairn-setup."

Resumed. Title "CONTINUE SETTING UP". The first row is "Site name  {site name}". Lines: "Setup stopped earlier. It finished {n} of 12 steps."
then "Press Enter to continue from {next row's label}." Keys: `Enter continue   Ctrl+C stop`. The questions and
Review don't show again, since the run file holds the answers. The sign-in screen shows only when `whoami` says
the session is gone.

Refusals before the first screen, each one sentence on stderr with exit code 1:

- No terminal: "Setup needs a terminal. Run npx cairn new in a terminal window, not through a pipe or a script."
- SSH (`SSH_CONNECTION` or `SSH_TTY` is set): "Setup can't run over SSH. GitHub sends each approval back to a
  browser on the computer that runs setup. Run it in a terminal on the computer you browse from."

### Conditions

`live-records` registers these sixteen in `src/lib/diagnostics/conditions.ts`, each with severity `blocker` and
the anchor `is-it-working.md#fix-what-the-error-message-names`, and raises the count in `conditions.test.ts` from
53 to 69. `title` is what happened and `remediation` is what to do. Each `why` is one or two sentences from the
section named.

| Id | Title | Remediation | Why, from |
| --- | --- | --- | --- |
| `setup.no-terminal` | Setup needs a terminal | Run `npx cairn new` in a terminal window, not through a pipe or a script. | 8 |
| `setup.over-ssh` | Setup can't run over SSH | Run setup in a terminal on the computer you browse from. | 8 |
| `setup.no-keyring` | This computer has no keychain setup can reach | Run setup in a desktop session, or put a Cloudflare API token in `CAIRN_CF_SETUP_TOKEN`. | 6 |
| `setup.sign-in-failed` | Cloudflare sign-in didn't finish | Check your network connection, then run the command again. | 6 |
| `setup.token-rejected` | Cloudflare rejected the token in `CAIRN_CF_SETUP_TOKEN` | Check that the token is active, has no IP filter that excludes this computer, and can read zones and create account API tokens. Then run the command again. | 6 |
| `setup.token-role-missing` | Your Cloudflare role can't create API tokens | Ask the account's owner for the Super Administrator or API Token Provisioning role, then run the command again. | 3, C13 |
| `setup.no-domain` | The Cloudflare account has no active domain | Add a domain to Cloudflare, wait until it shows Active, then run the command again. | 6 |
| `setup.address-in-use` | The address already has a DNS record | Choose another address, or delete the record in Cloudflare. | 6 |
| `setup.name-taken` | Cloudflare already has something with this site's name | Choose another site name, or delete the Worker, database, or bucket the message names. | 5 |
| `setup.provider-unreachable` | Setup couldn't reach Cloudflare or GitHub | Check your network connection, then run the command again. Setup goes on from where it stopped. | 5 |
| `setup.provider-refused` | Cloudflare or GitHub refused a request | Read the message above. Then run the command again. Setup goes on from where it stopped. | 5 |
| `setup.approval-timed-out` | A browser approval wasn't finished in time | Run the command again and finish the page setup opens. | 7 |
| `setup.install-refused` | The GitHub App isn't installed on one empty repository | Create an empty repository in your own account, then run the command again and install the app on that repository only. | 7 |
| `setup.app-key-lost` | The GitHub App's key is gone | Delete the app at the address the message names, then run the command again. Setup creates a new app. | 5 |
| `setup.key-file-refused` | Setup won't use the key file | Delete `.cairn/app-key.json` if you didn't expect it, check that the folder is yours alone, then run the command again. | 5 |
| `setup.https-timeout` | The site's address didn't answer in time | Wait a few minutes, then run the command again. Setup waits again without redoing the deploy. | 6 |

### The failures table (#400, #405)

A failed step shows the rows "What happened", "What setup did", and "Left in place" beside a failing margin, then the heading "What to Do". `happened` is the condition's
`title` and `do` is its `remediation`. `did` comes from one table in `src/lib/cli/setup/failures.ts`, keyed by
condition id, and `left` from the function that lists what exists. No call site holds a failure sentence. The
`did` sentences: for `setup.provider-unreachable` and `setup.provider-refused`, "Setup stopped at this step and
kept what it had finished."; for `setup.approval-timed-out`, "Setup closed the local page and kept what it had
finished."; for `setup.install-refused`, "Setup removed each install it couldn't use."; for `setup.app-key-lost`,
"Setup forgot the app, since it can't sign in as it."; for `setup.https-timeout`, "Setup deployed the site and
stopped waiting."; for `setup.key-file-refused`, "Setup left the file untouched."; for every other id, "Setup
stopped before it created anything." when `leftInPlace` lists nothing, and "Setup stopped at this step and kept what
it had finished." when it lists anything. The second case is real: `setup.token-role-missing` arises after the first
deploy, and a sign-in can fail on a run that continues an earlier one.

### Cases and their tests

Each case in the brief has a sentence above and a test against the stand-ins. The test's title is in the task's
goal table.

| Case | Sentence | Task |
| --- | --- | --- |
| API token switch off | Sign in, "Switch off" | `live-cf-session`, `live-screens-accounts` |
| Sign-in code expired | Sign in, "Expired" | `live-cf-session`, `live-screens-accounts` |
| Several Cloudflare accounts | "Choose a Cloudflare account" | `live-screens-accounts` |
| No domain | `setup.no-domain` | `live-cf-resources`, `live-flow` |
| Address already in use | `setup.address-in-use` | `live-cf-resources` |
| Repository name taken, or another name used | "Setup is using the repository" | `live-gh-install` |
| Existing repository with files | local page, "Files" | `live-gh-install` |
| An organization's repository | `setup.install-refused` and the docs | `live-gh-install`, `live-docs-setup` |
| App name taken | the returned slug is used | `live-gh-app` |
| Install skipped | `setup.approval-timed-out` | `live-gh-install` |
| Install on all repositories | local page, "All repositories" | `live-gh-install` |
| Run over SSH | `setup.over-ssh` | `live-command` |
| No network | `setup.provider-unreachable` | `live-transport`, `live-cf-run` |
| Ctrl+C at each step | the stopped screen | `live-flow` |
| Failed first workflow run | "GitHub's first deploy failed" | `live-gh-push`, `live-steps-deploy` |
| Setup run again after each | the resumed screen | `live-flow` |

## 9. The records

Each choice was held against the seven tests in `building-from-specs`: high value or risk, a stakeholder's
concern, a quality well beyond today's, an outside dependency, a cut across many parts, a first of its kind, and
trouble before. Nine meet one or more, and `live-records` writes each file below word for word before any code
lands. Records run to 0030 today.

`docs/decisions/0031-setup-keeps-what-a-run-learns-in-a-run-file.md` (it cuts across every step and adds to 0022):

```markdown
# Setup keeps what a run learns in `.cairn/run.json`

## Status

Accepted. Adds to record 0022.

## Context

Record 0022 saves a run's inputs once in `.cairn/setup.json` and refuses a changed value. A live run learns ids
as it goes: the Cloudflare account, the database, the app, the install, the deploy token. Some can't be looked up
again, and a stopped run needs them to continue.

## Decision

Options: (1) widen `setup.json`, the plainest, which breaks 0022's rule that a saved value never changes; (2) a
second file for what a run learns; (3) ask the providers for everything on each run. We pick 2. `.cairn/run.json`
holds answers, ids, and flags, and never a secret. One module reads and writes it, with a closed schema and an
atomic write. Each step's `done` still reads the provider or the folder first.

## Consequences

The docs explain two files in `.cairn/`. A lost run file costs the owner a manual cleanup of what setup can't
find by name. To undo, fold the fields into `setup.json` in one module. Task `live-state` tests a missing and a
damaged file.
```

`docs/decisions/0032-the-app-key-lives-in-one-private-file-until-the-site-is-live.md` (high risk, and Geoff's
condition):

```markdown
# The app's key lives in one private file until the site is live

## Status

Accepted.

## Context

GitHub returns the app's private key once. Setup acts as the app with it, `cf deploy` needs it as the Worker's
secret, and a stopped run must continue. GitHub prefers a key vault and allows an environment variable.
Geoff chose a private file, "assuming that's reasonable security practice".

## Decision

Options: (1) the keychain, plus a temporary file for the deploy; (2) one file, `.cairn/app-key.json`, in the form
`cf deploy --secrets-file` reads; (3) the environment only, the plainest, which can't continue a stopped run. We
pick 2. The file is created with mode 0600 in a 0700 folder, after the ignore rule is on disk. A symbolic link is
refused, the key is never printed, and setup deletes the file when the site is live.

## Consequences

The key sits on disk for minutes and reaches one repository. Deleting the file doesn't revoke the key, since the
Worker holds a copy. On Windows a mode has no effect, and the user folder's access list protects the file. To
undo, move the key behind the keychain in `key-file.ts`. `live-state` tests each rule.
```

`docs/decisions/0033-setup-creates-the-deploy-token-and-it-reaches-the-whole-account.md` (high risk, and Geoff's
ruling):

```markdown
# Setup creates the deploy token, and it reaches the whole account

## Status

Accepted.

## Context

GitHub Actions deploys the site, so the repository needs a Cloudflare token. Cloudflare refuses a token policy
that names one Worker (code 1001). Geoff chose that setup creates the token, knowing it "covers every Worker in
the account".

## Decision

Options: (1) the owner makes a token by hand, the plainest; (2) setup creates one with Workers Scripts Write and
D1 Write on the one account; (3) setup stores the owner's sign-in or a supplied token. We pick 2. The token has
no R2 permission and no expiry. A token supplied in `CAIRN_CF_SETUP_TOKEN` creates the deploy token and is never
stored. Review and the finished screen state the reach and how to revoke it.

## Consequences

A leaked repository secret can change every Worker and database in the account, so the docs tell an owner with
other important sites to use a separate account. Cloudflare shows the value once: a run that loses it deletes
that token by id or name and creates another. To undo, swap the policy in `cloudflare/token.ts`. Measured
2026-12-25: the pair applied the migrations and redeployed.
```

`docs/decisions/0034-github-is-set-up-by-the-owners-repository-and-the-app-alone.md` (high risk, and an outside
dependency):

```markdown
# GitHub is set up by the owner's repository and the app alone

## Status

Accepted.

## Context

Setup needs a repository, a GitHub App the site saves through, and a first push. A user token with `repo` scope
would reach every repository the owner has. GitHub's install page starts on "All repositories".

## Decision

Options: (1) a user token with `repo` scope, the plainest; (2) the owner creates the repository, setup creates
the app from a manifest, the owner installs it on that repository, and setup acts only as the app; (3) the owner
does all of it by hand. We pick 2. Setup holds no user token and keeps no client secret. What a redirect carries
is a claim that setup checks with the app's JWT. Each installation token is limited to the one repository. An
install on anything else is deleted and asked for again.

## Consequences

The owner approves three GitHub pages, which start from one local page. An organization's repository is out of
reach until a later round. Only `src/lib/cli/setup/github/` holds a GitHub credential. To undo, replace that
folder. Measured on 2026-12-25 (setup-live research 3, G1 to G8).
```

`docs/decisions/0035-the-cf-profile-is-setups-cloudflare-session-and-setup-ends-it.md` (an outside dependency,
and a first of its kind):

```markdown
# The `cf` profile is setup's Cloudflare session, and setup ends it

## Status

Accepted.

## Context

Setup creates Cloudflare resources as the owner. Cloudflare's own tool, `cf`, signs in with a link and a code and
keeps the session in the system keychain. Without a keychain it writes the session to a plain file.

## Decision

Options: (1) implement the sign-in and the API ourselves; (2) run the engine's pinned `cf` under the profile
`cairn-setup`, with `CLOUDFLARE_AUTH_USE_KEYRING=true` given to that child only; (3) the owner signs in with `cf`
first, the plainest, which leaves a wide sign-in behind. We pick 2. Setup deletes the profile when the site is
live. With no keychain it stops and names the token variable.

## Consequences

Setup depends on an exact `cf` version and parses its output, so it asks for JSON, checks each shape, and tests
against a stand-in that holds the measured shapes. `cf` becomes a runtime dependency of the engine. A `cf` bump
reruns those tests and, for a sign-in change, a live run. To undo, replace `cloudflare/run.ts`. Measured on
2026-12-25 with `cf` 1.4.0 (setup-live research 3, C1 to C8).
```

`docs/decisions/0036-the-first-deploy-runs-on-the-owners-computer-before-the-push.md` (it sets the order of
every step after the commit):

```markdown
# The first deploy runs on the owner's computer, before the push

## Status

Accepted.

## Context

The Worker needs the app's key as a secret, and a deploy with a declared secret unset is refused. The generated
workflow deploys on every push with the deploy token alone.

## Decision

Options: (1) push first and give the workflow the key as a second Actions secret, the plainest; (2) deploy from
the owner's computer with `--secrets-file`, then store the deploy token and push; (3) set up no workflow. We pick
2. The key never enters GitHub. Later deploys keep the secret and the domain. A first workflow run that fails is
reported on the finished screen and doesn't undo the site.

## Consequences

The first workflow run repeats the deploy, which costs about a minute. The site is live before GitHub has its
code, so a stop between the two leaves a site whose repository is empty, and a rerun pushes. To undo, reorder the
step table. Measured on 2026-12-25 (setup-live research 3, C4, C6, G6).
```

`docs/decisions/0037-setup-looks-the-address-up-over-https-before-it-waits-for-the-site.md` (trouble before,
#470):

```markdown
# Setup looks the address up over HTTPS before it waits for the site

## Status

Accepted.

## Context

After the first deploy, setup waits until the site's address answers over HTTPS. The old tool polled through the
system resolver. A lookup made before the record existed cached "no such name" for 30 minutes, and one run waited
11 minutes for a site that already answered. Asked directly on 2026-12-25, the zone's nameserver returned no
address for a record that existed.

## Decision

Options: (1) poll through the system resolver, the plainest; (2) ask the zone's nameserver, then dial; (3) look
the host up at `https://1.1.1.1/dns-query`, then dial that address over TLS with the host as the server name. We pick 3. The wait proves the certificate and the Worker and leaves the owner's resolver cache
alone. When the lookup service can't be reached, setup falls back to 1 and says so. After 15 minutes the wait
stops, and a rerun continues it.

## Consequences

One request goes to a second Cloudflare host and carries only the site's name. To undo, replace `https-wait.ts`.
`live-https` tests both paths. The time from deploy to HTTPS is unmeasured, and `live-run` records it.
```

`docs/decisions/0038-setup-writes-the-owners-first-sign-in-into-the-database.md` (a sign-in path, and a first of
its kind):

```markdown
# Setup writes the owner's first sign-in into the database

## Status

Accepted.

## Context

A new site has no editor, so nobody can ask it for a sign-in link. Cloudflare refuses mail from a new sending
domain for about a minute, so a first sign-in that depends on mail can fail on a working site.

## Decision

Options: (1) the owner asks the sign-in page for a link, the plainest, which needs an owner row and working
mail first; (2) a setup-only route on the site that mints a link; (3) setup writes the owner row and one
unbound sign-in row into the remote database with `cf d1 query`, and shows the link. We pick 3. The token comes
from the site's own `generateToken` and `hashToken`, lasts 10 minutes, and works once. Setup shows it only on
the finished screen and opens it. A rerun writes a new one.

## Consequences

Setup knows two table shapes, and an integration test runs its statements against the real migrations to catch
a change. Whoever holds the Cloudflare session could already write these rows, so the path adds no new power. To
undo, delete the step and keep option 1.
```

`docs/decisions/0039-every-provider-call-goes-through-one-client-and-one-scrubber.md` (it cuts across every
credential module):

```markdown
# Every provider call goes through one client and one scrubber

## Status

Accepted.

## Context

Setup holds a Cloudflare session, a deploy token, an app key, installation tokens, and a sign-in token, and it
talks to three hosts. A token leaks through an error message, a followed redirect, or a test hook that moves a
call to another host.

## Decision

Options: (1) each module calls `fetch` and words its own errors, the plainest; (2) one HTTP client bound to one
origin, with a 15-second limit and no redirect followed, one runner for `cf`, and one scrubber that every output
path calls; (3) a provider's SDK for each service. We pick 2. Tests reach the stand-ins through an `endpoints`
argument that only a test passes. No environment variable or flag can move a call to another host.

## Consequences

A new provider call costs a line in a client module, never a new `fetch`. The scrubber must learn each secret
when it is made, and each credential task tests that. Loosening the rule is one edit in `http.ts`, so a reviewer
of that file reads this record first. Task `live-transport` tests each rule.
```

The rewritten ledger entry. `live-records` replaces the whole entry at `docs/internal/engine-rulings.md:558`
with this text, keeping the two spaces before the parenthesis that `npm run check:rulings-format` requires. This
closes #424.

```markdown
## scope-verdict-setup-token: `cairn new` takes a Cloudflare token from one environment variable  (accept, 2026-12-25, setup-live)

- **Verdict:** accept. A Cloudflare API token in `CAIRN_CF_SETUP_TOKEN` stands in for the Cloudflare sign-in, for
  a computer with no keychain and for an unattended run.
- **Shape:** one environment variable, with no flag, file, or stored copy. Setup checks the token before it
  creates anything, uses it for every Cloudflare call, and uses it to create the separate deploy token of record
  0033. The supplied token is never stored: only the deploy token becomes the repository's secret. It must be
  able to create account tokens, so it is as wide as a signed-in session, which is why setup holds it only for
  the run.
- **Reopens on:** a request for a second way to supply the token, or for setup to store the supplied token.
```

Screened out, since none meets a test and each costs one module to undo: `libsodium-wrappers` for the sealed box;
names with no suffix; the command hidden from the help until the live run; the author's noreply address; the
shared `runSteps` loop; the failures table; and the 15-minute and 10-minute limits. `cf` as a runtime dependency
and the local page are inside records 0035 and 0034.

## 10. Notes for each task

Every new module is under `src/lib/cli/setup/` unless a note says otherwise. A task reads the merged code of its
parents for their exact signatures. The shapes below are the ones later tasks depend on.

**`live-records`.** The nine files and the ledger entry of section 9, word for word. The sixteen conditions of
section 8 go in `src/lib/diagnostics/conditions.ts` after `setup.step-failed`, and `conditions.test.ts:141`
becomes `toHaveLength(69)`. `knip.jsonc` gains the entry `"src/lib/cli/setup/**/*.ts!"` beside
`"src/lib/cli/setup/index.ts!"`, with a comment that `live-command` removes it. Without it, each module that lands
before the command fails `check:dead-code` (section 4).

**`live-paths`.** It runs after the live run. In `.claude/skills/cairn-build/SKILL.md`, the `auth-data` line
gains `src/lib/cli/setup/{cloudflare,github}/**`,
`src/lib/cli/setup/{key-file,run-file,scrub,http,https-wait,steps-accounts,steps-deploy,flow}.ts`, and
`src/lib/cli/site/child.ts`, before `migrations*/**`. Nothing else changes. The task is Ask because the file is
under `.claude/**`. Its body lists the same globs with the braces written out, for the workstation's
`claude-show-merge` list, which the session that merges it changes at the same sitting by the workstation's own
process (section 11). Until it merges, each credential task's spec paragraph names the risk class itself.

**`live-cf-run`.** `cloudflare/run.ts`: `credentialSource(env)` returns `{ kind: 'profile' }` or
`{ kind: 'token', token }`, and `createCfRunner({ source, scrub, binary?, accountId? })` returns `run(args,
{ cwd, signal?, onOutput? })` and `runJson(args, { cwd, signal? })`. A non-zero exit throws
`setup.provider-refused` with `cf`'s scrubbed message, or `setup.provider-unreachable` when the message names a
network failure. `src/lib/cli/site/child.ts` gains two options, `signal` (an abort kills the child) and
`onOutput` (each chunk as it arrives, which the sign-in needs), and the seven new withheld names, mirrored in
`packages/cairn-cms-dev/src/media-seed/child.ts`. `cf` goes to 1.4.0 by `standards:dependency-upgrade` in
`package.json`, `examples/showcase/package.json`, and `src/lib/scaffold/owner.ts:422`, with both lockfiles, and
moves to the engine's `dependencies`. `_fake-cf.mjs` is written here (section 5). Check that a site copy still
builds with the new `cf` (the Copies row).

**`live-transport`.** `scrub.ts`: `createScrubber()` returns `{ add(secret), scrub(text) }`. `http.ts`:
`createClient(origin, { scrub, signal? })` returns `request(method, path, { headers?, body? })`, which resolves
with `{ status, json }` and throws `setup.provider-unreachable` on a network error or the 15-second limit. A 3xx
is returned to the caller as a status, never followed. `_fake-github.ts` is written here.

**`live-state`.** `run-file.ts` (`readRunFile`, `updateRunFile`; a damaged file is `setup.state-unreadable`,
which exists), `key-file.ts` (`writeAppKey`, `readAppKey`, `deleteAppKey`, `APP_KEY_PATH`), `names.ts`
(`deriveNames`), and `old-records.ts` (`findOldRecords(env)`, `deleteOldRecords(paths)`). `commit.ts` gains the
`git check-ignore` guard. The key-file tests run on POSIX, and one test under a Windows-only condition records
that the mode is skipped there.

**`live-cf-session`.** `cloudflare/session.ts`: `startSignIn(runner, { signal })` returns the link, the code,
the deadline, and a promise of `'signed-in' | 'expired'`; `readSession(runner)` returns `whoami`'s fields or
nothing; `canCreateTokens(session)`; `checkSuppliedToken(runner)`; `signOut(runner)`. The link and the code are
read from the child's output by pattern, and a line that matches neither is ignored. The pattern is written from
the `cf` 1.4.0 source in `node_modules/cf`, since the trial recorded the behavior and not the text.

**`live-cf-resources`.** `cloudflare/resources.ts`: `listDomains`, `checkAddress`, `checkNames`, and a `done`
and a `create` for the database, the bucket, and the email subdomain. Every list call is help-text only
(section 3), so the stand-in's replies are written from `cf`'s source, and the body says so.

**`live-cf-deploy`.** `cloudflare/deploy.ts`: `build`, `migrate`, `deploy`, each a `done` and a `run`.
`src/lib/scaffold/cloudflare.ts` gains `domains` (section 6), and the scaffold's own tests and the site copies
must still pass.

**`live-cf-token`.** `cloudflare/token.ts`: `createDeployToken(runner, { name, accountId })` returns the id and
the value, and registers the value with the scrubber before it returns. `deleteDeployTokens(runner, { id?, name
})`. The policy JSON is in section 3, C5.

**`live-https`.** `https-wait.ts`: `waitForHttps(host, { lookupUrl, signal, onFallback, now?, sleep? })`. The
lookup goes through `http.ts`. The dial uses `node:https` with `servername`, since `fetch` can't set one. The
test serves TLS on loopback with a test certificate and a custom CA option that only the test passes.

**`live-gh-app`.** `github/pages.ts` (HTML as TypeScript strings, since a new shipped file kind would need a
change under `scripts/checks/**`), `github/server.ts` (the loopback server and its state check), and
`github/app.ts` (the manifest, the conversion, the author). The server never puts a secret in a page or a URL.
The conversion's key goes to `writeAppKey` after the ids are in the run file.

**`live-gh-install`.** `github/install.ts`: `checkInstall`, `repairInstall`, `installationToken`. It signs with
`appJwt` from `src/lib/github/`. Only the JWT lists installations, and the redirect's id is used for nothing but
a log line.

**`live-gh-secret`.** `github/secret.ts`: `storeSecret(client, { repository, name, value, token })`.
`libsodium-wrappers` 0.9.0 is added to `dependencies` at an exact version, with its types package under
`devDependencies` if it ships none, and is loaded by `await import()` inside the one function. A test opens the
sealed value with a key pair it made.

**`live-gh-push`.** `github/push.ts`: `pushSite({ root, repository, branch, token, remoteBase })` and
`waitForWorkflow`. `child.ts` also drops every inherited name that starts with `GIT_` (#397). `runStepGit` sets
the author's `GIT_*` names itself after that, so the commit step is unchanged. The test pushes to a bare
repository in a temporary folder through a local HTTP stand-in or a `file:` remote base, and reads the child's
environment from a wrapper script.

**`live-seed`.** `cloudflare/seed.ts`: `ownerStatements({ email, now })` returns the two statements and the
token, and `seedOwner` runs them through `cf d1 query`. `sendFirstMail` retries as section 6 says. An
integration test runs the statements on the test database that `src/tests/integration/_apply-migrations.ts`
fills, and then confirms the token through the auth store.

**`live-steps-accounts`.** `step.ts` gains `runSteps` and `LiveContext`, and `run.ts` calls `runSteps`.
`steps-accounts.ts` holds the steps `database`, `bucket`, `email`, `app`, and `app-install`, and a function that
builds `SetupInputs` from the run file and saves them. `setup-copies.test.ts` must pass unchanged, since
`runSetup`'s contract doesn't change.

**`live-steps-deploy`.** `steps-deploy.ts` holds `build`, `migrate`, `deploy`, `https`, `deploy-token`, `push`,
`workflow`, `owner`, and `cleanup`. `deploy-token` is one step, so the value never leaves memory between the
create and the store.

**`live-failures`.** `failures.ts` (the table of section 8 and `failureFor(error, runFile)`, which returns a
`StepFailure`) and `left.ts` (`leftInPlace(runFile, { keyFileExists, signedIn })`, which returns the lines the
stopped and finished screens show). A test holds that every `setup.*` condition has a `did` sentence.

**`live-screens-accounts`.** New in `src/lib/cli/term/`: `sign-in.ts` (`showSignIn(terminal, { start, check
})`) and `choose.ts` (`showChoice(terminal, { title, line, rows })` and `showDomain(terminal, { domains,
checkAddress })`). `review.ts` takes the Deploy token row and the editable Sign-in email. `welcome.ts` takes the
new sentences and an optional notice. A screen takes functions and never starts a program (record 0025). Each
new screen gets a sample in `scripts/lab/term-screens.mjs`.

**`live-screens-finish`.** `progress.ts` and `progress-state.ts` take `link` and `until` on a `waiting` event
and show the countdown in the last five minutes. New: `finished.ts` (`showFinished`), `resume.ts`
(`showResume`), and the list of what is left on the stopped screen. A final screen prints every line, as the
running chain's research 9 says, so it may be longer than the window.

**`live-flow`.** `flow.ts`: `runLiveSetup({ root, streams, env, endpoints?, signal? })` returns an exit code. It
holds the default endpoints, awaits `openTerminal`, shows `showSite` and then the other screens in order, runs the three step groups under
`showProgress`, maps `onStep` and each step's `report` to events, turns a thrown error into a `StepFailure` with
`failureFor`, and ends on the finished or stopped screen. The test `cli-setup-flow.test.ts` runs the whole flow
against both stand-ins, then stops it at each of the twelve rows in turn and runs it again.

**`live-command`.** `src/lib/cli/commands/new.ts`, a `COMMANDS` entry in `frame.ts`, and `streams` on
`RunOptions` and `CommandInput`, filled by `bin.ts`. The command takes no option and no positional this round.
`ROOT_HELP` doesn't change, so `root.txt` needs no `new.txt` (section 4). The temporary knip entry is removed,
and the body says whether the two index entries stay.

**`live-shots`.** As the running chain's `term-shots`: `scripts/lab/term-shots.mjs` gains the new screens and
states, fresh graders on Opus read the captures, and one fix round follows. It also captures the four local
pages at 390 and 1440 pixels wide with the repo's Playwright, from the lab runner's sample server. `$S` is
`$HOME/.local/state/cairn-setup-live`.

**`live-look`.** As `term-look`: one local page of every new capture, light beside dark, and the proof file `P`,
`docs/internal/plans/2026-12-25-setup-live-proof.md`. It publishes nothing.

**`live-run`.** The task session writes the run sheet `L`, `docs/internal/plans/2026-12-25-setup-live-run.md`,
and stops. It can't ask Geoff for an approval, so the session he talks to does the live part at one sitting, in
this order, and writes what it finds into `L` on the task's branch before Geoff merges it.

1. Publish a dev snapshot from `main`, after CI is green: `gh workflow run publish.yml --ref main -f
   snapshot=0.99.0-dev.<n>`, then `npm view @glw907/cairn-cms@gate version` (`cairn-proving-setup`). A snapshot
   takes no version bump in the repository, no tag, and no changelog heading, and `latest` and `next` don't
   move. GitHub's first workflow run installs the engine from npm, so nothing local can stand in for it.
2. `bash scripts/gate/run-gate.sh sweep`, read what it lists, then `sweep --apply`.
3. In a new folder under `$HOME/.cache/cairn-tmp`: `npm install @glw907/cairn-cms@gate`, then `npx cairn new` in
   `tmux`. The site is `Cairn gate <run id>` on `gate.carin-test.org`, with the run id as `YYMMDDHHMM` in UTC.
4. Geoff opens the Cloudflare link and enters the code. The session drives the three GitHub pages on
   `glw907-test` with `scripts/gate/browser.mjs`, under the test-account rule.
5. It records in `L`, under a line that reads `Result: passed` or `Result: failed`: each row's time, the time from deploy to HTTPS, the switch's label, whether the workflow
   run passed, whether the sign-in link reached the admin, and a capture of each screen that shows no secret. It
   stops this same run once with Ctrl+C at the install row and continues it, to prove a rerun on real accounts. A
   separate second site would need another Cloudflare approval, since setup signs out when a site is live.
6. Removal: the app by its slug with `deleteGithubApp`; `sweep --apply` for the repository, the domain, the
   Worker, the database, and the bucket; then, under a second Cloudflare approval on a throwaway profile, the
   email subdomain, the `_dmarc` record, and the deploy token. `L` lists anything it couldn't remove.

The task session leaves the line as `Result: not yet run`. The two docs tasks and `live-unhide` each hold a goal
row that reads `Result: passed` in `L` on `main`, so no page and no help line lands on a run that failed. When
the run finds a defect, Geoff says "send back" with what failed, a fix session builds the fix on the task's
branch, and he merges that pull request with `Result: failed`. The session he talks to then publishes the next
snapshot, runs the sheet again, and commits the new result to `L` as a direct change.

**`live-unhide`.** `ROOT_HELP` gains the `new` line, `src/tests/fixtures/cli-help/root.txt` and `new.txt` are
written, and one test file holds the exact text of every screen, as the running chain left for "the next
round's first task". It launches after the live run and holds on `live-look` and both docs tasks, so the command
is listed only once its look is approved and its pages are true.

**`live-docs-setup` and `live-docs-credentials`.** Section 12 lists each page and what is stale. Each task loads
`cairn-writing-docs`, drafts from the page's brief, and runs `docs-fact-checker` in a fresh context.

**`live-close`.** `cairn-build` "Close checklist", from each merged body's `## Changelog` line.

## 11. Minutes, size, and tiers

**Ran:** `task-report --repo cairn-cms` for 2026-11-26 to 2026-12-26. Of 175 tasks the planned median is 80
minutes and the actual median 62. Actual over planned is 0.8 at the median and 1.7 at the ninetieth percentile.
A pull request takes a median of 111 minutes from open to merge, of which local gates take 26 and CI 42. The
running chain's research puts wall-clock time at 0.97 of planned minutes on the longest path, and a usage point
at 32 planned minutes.

| Task | Minutes | Like task | Its plan |
| --- | --- | --- | --- |
| `live-records` | 50 | `term-close`, plus nine files of given text | 30 |
| `live-paths`, `live-look`, `live-close` | 20, 30, 30 | `term-look`, `term-close` | 30 |
| `live-cf-run`, `live-cf-deploy`, `live-state` | 80, 70, 75 | `site-fixes` | 70 |
| `live-transport`, `live-https`, `live-seed`, `live-failures` | 60, 55, 60, 50 | `site-choices` | 55 |
| `live-cf-token`, `live-gh-secret`, `live-command`, `live-run` | 50 each | `term-ground`, `seed-env` | 50, 40 |
| `live-cf-session`, `live-cf-resources`, `live-gh-install` | 75 each | `term-progress` | 75 |
| `live-gh-app`, `live-steps-deploy`, `live-flow`, `live-screens-accounts` | 85 each | `term-questions` | 85 |
| `live-steps-accounts`, `live-screens-finish` | 80 each | `term-questions` | 85 |
| `live-gh-push` | 65 | `term-review` | 65 |
| `live-shots` | 75 | `term-shots` | 75 |
| `live-unhide` | 45 | `update-wording`, plus fixtures | 30 |
| `live-docs-setup`, `live-docs-credentials` | 85, 80 | the docs tasks in `task-report`, median 80 | 80 |

The round is 29 tasks and 1,855 planned minutes, which is about 58 usage points. The 24 tasks through the live
run are 1,595 minutes, about 50 points. The five after it are 260 minutes, about 8 points. The longest path
before the live run is `live-records`, `live-transport`, `live-gh-app`, `live-gh-install`,
`live-steps-accounts`, `live-steps-deploy`, `live-flow`, `live-command`, `live-shots`, `live-look`: 675 planned
minutes, about 11 hours at the last round's pace. After the live run the longest path is `live-docs-setup`,
`live-unhide`, then `live-close`, 160 minutes. The command joins `cairn --help` only after both docs tasks
merge, so no release can list a command whose pages are stale.

Each build task is planned under 400 changed lines outside its `Exempt:` paths. The exempt paths are
`src/tests/**` and `scripts/lab/**`, as Geoff approved for the running chain on 2026-12-24, and the lockfiles in
the two tasks that change a dependency. `live-flow` and `live-gh-app` are the likeliest to pass 400.

**Ran:** `claude-show-merge --ask-only glw907/cairn-cms` prints 30 globs, matched by
`PurePosixPath(path).full_match(glob)`. One of this round's paths matches a glob: `.claude/skills/cairn-build/SKILL.md`
matches `.claude/**`, so `live-paths` is Ask. `live-look` and `live-run` are Ask by what their merges mean, not
by path.

**Read:** the list is written out in the workstation's `claude-show-merge` (`CAIRN_CMS`), under the comment
"cairn-build "Risk classes" in cairn-cms, auth-data then runner, braces written out". The workstation's test
`test_cairn_cms_list_follows_cairn_build` (`~/.dotfiles/tests/test_claude_show_merge.py:355`) fails when the map
names a glob the list lacks. So the map and the Ask-only list move together: a folder added to `auth-data` waits
for Geoff's merge from then on. Added at the start of this round, the credential folders would turn 16 of its
tasks into Ask tasks, each a stop. Merge terms can't lift that, because `GUARDED_TERMS` in the same script lists
only `glw907/dubplate`. The spec therefore builds the credential code as Show tasks that the security reviewer
reads, and changes the map last. That is a call about Geoff's own merges, so the spec asks him. No other task lists a matching path: `src/lib/cli/**`, `src/lib/scaffold/cloudflare.ts`,
`src/lib/scaffold/owner.ts`, `src/lib/diagnostics/conditions.ts`, `package.json`, `knip.jsonc`,
`docs/decisions/**`, `docs/internal/engine-rulings.md`, `docs/admin/**`, `scripts/lab/**`, and `src/tests/**`
match none. `cloudflare.config.ts` in the list is a file at the repository's root and doesn't match
`src/lib/scaffold/cloudflare.ts`. A task imports `src/lib/github/**` and `src/lib/auth/**` and changes neither.
No task touches `scripts/checks/**`, `scripts/gate/**`, `scripts/release/**`, `.github/**`, or
`schema/cairn-setup-event.schema.json`.

## 12. The backlog, the stale pages, and the closeout

Read in `BACKLOG.md` at the SHA. The closeout session makes these edits, never a task.

| Item | Verdict | By |
| --- | --- | --- |
| #808 first deploy needs the key | finished | `live-cf-deploy`, `live-steps-deploy` |
| #792 the shell overrides the key | finished: the code half was done, the docs half lands | `live-docs-credentials` |
| #461 (absorbs #354), #405 (absorbs #401) the finished screen names what is left | finished | `live-screens-finish`, `live-failures` |
| #462 the domain list starts with nothing selected | finished | `live-screens-accounts` |
| #463 the app's name doubles | finished | `live-state` |
| #400 failure sentences from one table | finished | `live-failures` |
| #468 the approval countdown | finished | `live-screens-finish` |
| #408 old wizard records | finished | `live-state`, `live-screens-accounts` |
| #470 the HTTPS wait | finished, by another design (record 0037) | `live-https` |
| #473 the install stays off all repositories | finished | `live-gh-install` |
| #422 check a supplied token first | finished | `live-cf-session` |
| #424 the deploy secret is the whole setup token | finished | `live-records`, `live-cf-token` |
| #397 token-bearing git calls | finished | `live-gh-push` |
| #389 the `auth-data` path map | finished | `live-paths` |
| #842 setup recovery's stale line | finished | `live-docs-setup` |
| #437 provider clients a test can point at a fake | finished: the flow test is that net, by an argument and not an address | `live-flow` |
| #553 port 49152 | stale: the server binds port 0, and the pages stop naming the port | `live-docs-setup` |
| #807, #811 | already done (section 2) | none |
| #508 | already closed in the archive: it describes the deleted Go command | none |
| #393 a stopped keyring probe | stale: setup writes no keyring entry, `cf` does | none |
| #402 a suffixed summary in 24 rows | stale: no name takes a suffix | none |
| #395 a killed run's bucket | finished: a resumed run takes the bucket by name (section 5) | `live-cf-resources` |
| #383 show a failed deploy in the admin | open; the manifest grants `actions: read` again | none |
| #841 a release with the `cairn` command | open, and it gates offering setup to anyone | none |
| #843 a deleted file stops a second run | open (on touch `write-files.ts`, which no task changes) | none |
| #453, #469, #355, #356, #349, #560 | open, for the second spec | none |

The closeout files three items: update `APP_NAME` in `scripts/gate/sweep.mjs:18`, which expects the doubled name
this round removes; remove `approve-install-all` from `schema/cairn-setup-event.schema.json:19` and
`scripts/gate/grade.mjs:47`; and prove setup on macOS and Windows. It rewrites `ROADMAP.md:75-76`, which says the
Go tool's `cairn new` replaces the wizard, and marks route rounds `access` and `setup` done for a person at a
terminal.

Stale pages, with what each count is today (**Ran**, `grep -c` in the file):

| Page | Stale today | Task |
| --- | --- | --- |
| `docs/admin/create-your-site.md` | `npm create cairn-site` 2, port 49152 2, the names and the `-2` suffix at lines 52 to 61, the step labels at 88 to 99 | `live-docs-setup` |
| `docs/admin/before-you-start.md` | keyring 1, port 1, the folder "named for the repository" at 36 and 50 | `live-docs-setup` |
| `docs/admin/setup-recovery.md` | keyring 4, `npm create cairn-site` 1, port 1, line 14 (#842) | `live-docs-setup` |
| `docs/admin/setup-reference.md` | keyring 1, port 1, `approve-install-all` 2 (lines 62 and 97), the suffix rule at 46 to 52 | `live-docs-setup` |
| `docs/admin/credentials.md` | keyring 12, the all-repositories installation at line 27, the registry folder at 54 | `live-docs-credentials` |
| `docs/admin/set-up-with-an-agent.md` | keyring 1, `npm create cairn-site` 1, `approve-install-all` 1; only its token section changes this round | `live-docs-credentials` |
| `docs/admin/deploys.md` 20 to 32, `own-your-domain.md`, `rotate-the-github-app-key.md` | the deploy secret, the address, and where the key lives | `live-docs-credentials` |
| `README.md`, `docs/admin/README.md`, `plugins/cairn/skills/cairn-setting-up-a-site/SKILL.md:47` | how setup starts | `live-docs-credentials` |

`npm run check:docs-gate` checks pages and compares no source change to a page (section 4), so a code task
passes it without a docs edit. Each code task still shows the docs-rule search in its body and names the docs
task that changes the page. The pages land after the live run, since that run can still change a sentence.

`git grep -c 'cairn new' -- README.md docs/admin docs/editors skills` finds 15 files today, and 18 with `plugins`
and `docs/why-cairn.md` added. The file-list searches a docs task starts from: `git grep -n 'CAIRN_CF_SETUP_TOKEN'` (three pages under `docs/admin`), `git grep -n
'approve-install-all\|all repositories' -- docs`, `git grep -ni 'keyring' -- docs/admin`, and `git grep -n
'49152\|npm create cairn-site' -- docs README.md`.

## 13. What must be true at the start

The chain starts after `setup-screens` closes. Read on 2026-12-25, in this session:

```text
git -C ~/Projects/cairn-cms worktree list      main checkout busy; worktree term-review locked
gh pr list --state open                        #494 worktree-term-review, a draft
check-backlog                                  ok
check-backlog --due                            lists stale items: a full sweep is due
claude-worktree-busy ~/Projects/cairn-cms      busy, exit 1
```

The newest runs of `test`, `design`, and `e2e` on `main` succeeded, and one earlier `test` run failed at 21:36
UTC on 2026-12-25. The weekly usage wasn't read for this spec.

Launch check 3 also refuses a repository whose job took over 80 percent of its time limit in one of its last ten
runs. On 2026-12-24 the `theme-catalog` job did that twice (`2026-12-24-setup-screens-research.md`, section 15),
Geoff approved a waiver for that round, and the running chain's closeout files the item. Measured again on
2026-12-25 over the last 13 completed runs on `main`, against the 40-minute limit: 24.3, 29.7, 26.9, 27.2, 36.0,
21.2, 24.8, 22.5, 26.0, 31.3, 22.6, 25.0, and 26.0 minutes, newest first. The 36.0 is a failed run, and it alone
passes 80 percent (32 minutes). It leaves the last ten after six more runs. The spec asks for the waiver as its third
question in case it hasn't, and its launch list keeps the half of the check that matters here: the newest completed
run of each workflow on `main` passed.

Launch checks, each of which must print the value shown before the first tick:

```text
ls src/lib/cli/term/review.ts scripts/lab/term-shots.mjs                      both exist
gh pr list --state merged --head worktree-format-look --json number --jq length   1
gh pr list --state merged --head worktree-term-close --json number --jq length    1
gh pr list --state merged --head worktree-format-close --json number --jq length  1
npm run package && node dist/cli/bin.js --help | grep -ciE '^ +new '          0
ls docs/decisions | grep -cE '^00(3[1-9])-'                             0
grep -c "toHaveLength(53)" src/tests/unit/conditions.test.ts                  1
grep -c '"cf": "1.2.0"' package.json                                          1
```

The goal of `live-records` counts from `<base>` and takes the next free record numbers, so a count other than
53 or a record newer than 0030 changes nothing in the spec. The session that launches says so in its report when
either differs. This spec assumes four things of the
running chain's unmerged tasks: `term-review` exports a Review screen whose account rows are data the caller
hands in; `term-shots` leaves `scripts/lab/term-shots.mjs` with a `--list` flag; `format-look` merged, which is
Geoff's approval of the look these screens extend; and `term-close` left the command hidden.

## 14. Planning misses and the denials log

**Ran:** `task-report` counts 162 planning misses in 89 of 221 pull requests: a wrong file list 46, a wrong
mechanism 39, a stale fact 35, a design gap 14, a conflict 13, an ambiguity 9, an estimate 5, a permission 1.
This spec answers the three largest this way. File lists are globs over a folder a task owns, and two tasks that
could run at once never share a file (section 10 and each `Hold`). Each mechanism is labelled measured, read, or
assumed, and the assumed ones name the task that meets them first. Each "Today" value was run at the SHA
(section 4).

From the denials log, for every task session: don't wrap a command in `timeout`; don't pipe a gate or a test run
to `tail` or `head`; keep temporary files under `$HOME/.cache/cairn-tmp`; a `curl` with a credential may be
refused, and no task here needs one; `gh pr merge`, `kill`, `pkill`, and `git reset --hard` are refused in a
task session.

The guards, which every task's goal names. Each prints 0 on the final commit:

```text
git diff <base>...HEAD -- src/tests examples/showcase/e2e scripts packages | grep -cE '^\+.*(\.(skip|skipIf|runIf|todo|only|fails|fail|fixme)\b|\b(skip|todo):)'
git diff <base>...HEAD -- src/tests | grep -cE '^-\s*(it|test)\('
git diff --name-only <base>...HEAD -- examples/showcase/e2e | grep -c -- '-snapshots/'
```

The second guard counts a removed `it(` or `test(` line, so a renamed title reads as a deleted test. No task
renames a title that exists. Three names match an Ask-only glob wherever they sit: `hooks.server.ts`, `CLAUDE.md`,
and any path under a `preview/[token]/` folder. A test that needs one writes it into a temporary folder at run
time and commits no file of that name.

## 15. What the vendors say

- GitHub, "Best practices for creating a GitHub App"
  (`https://docs.github.com/en/apps/creating-github-apps/about-creating-github-apps/best-practices-for-creating-a-github-app`):
  "The private key for your GitHub App grants access to every account that the app is installed on." "It
  **must** be stored securely and never shared broadly." "Consider storing your GitHub App's private key in a
  key vault, such as Azure Key Vault, and making it sign-only." "Alternatively, you can store the key as an
  environment variable." "However, this is not as strong as storing the key in a key vault." "You should not
  generate more private keys than you need." "You should delete private keys that are no longer in use."
- Cloudflare, "Secrets" (`https://developers.cloudflare.com/workers/configuration/secrets/`): local secrets
  live in a `.dev.vars` or `.env` file beside the config, and such a file "should not be committed to git".
- GitHub CLI manual, `gh auth login` (`https://cli.github.com/manual/gh_auth_login`): the token is "stored
  securely in the system credential store", and when none is found "gh will fallback to writing the token to a
  plain text file".
- Cloudflare changelog, 2026-10-01
  (`https://developers.cloudflare.com/changelog/post/2026-10-01-account-api-token-provisioning/`): "Members can
  only create an Account API Token using the permissions they already have." "For OAuth-created tokens,
  permissions are also limited to the scopes granted during authorization."
- Cloudflare, "Using JSON" for DNS over HTTPS
  (`https://developers.cloudflare.com/1.1.1.1/encryption/dns-over-https/make-api-requests/dns-json/`): a `GET`
  with `accept: application/dns-json` and the parameters `name` and `type` returns `Status` and an `Answer` list
  whose entries have `name`, `type`, `TTL`, and `data`.
- GitHub, "Encrypting secrets for the REST API"
  (`https://docs.github.com/en/rest/guides/encrypting-secrets-for-the-rest-api`): "To use these endpoints, you
  must encrypt the secret value using libsodium." "If you are using Node.js, you can encrypt your secret using
  the libsodium-wrappers library."
- GitHub, "Email addresses reference"
  (`https://docs.github.com/en/account-and-profile/reference/email-addresses-reference`): "If you created your
  account after July 18, 2017, your `noreply` email address is an ID number and your username in the form of"
  `ID+USERNAME@users.noreply.github.com`.

How the key file meets Geoff's condition. A private file that git ignores is the practice two vendors document
for a local secret: Cloudflare's own secrets file, and the plain file `gh` falls back to. GitHub ranks a file or
an environment variable below a vault. This design narrows the gap three ways: the key reaches one repository,
the file lives for minutes, and setup deletes it. The keychain stays the stronger store, and record 0032 says
what moving to it costs.

## 16. Departures from the brief, and what wasn't run

Section 2 lists each departure from a claim of the brief with its evidence. In short: the pin is at line 305;
the key file is JSON; the live run needs a second Cloudflare approval, for removal; `live-cf-run` takes the `cf`
bump; the path map is its own Ask task and changes last, not first; the live run installs a dev snapshot, which
is a publish to the `gate` tag and the spec's first question for Geoff; and the token is narrower than route
acceptance item 4.

The brief expected six records, and there are nine. The HTTPS wait, the owner's first sign-in, and the transport
rule each meet a test of `planning-a-system.md`. The second reader drew 18 tasks, and there are 29. No task may
pass 90 minutes, and two tasks that run at once may not share a file.

The spec also departs from the brief's shape in these ways:

- **Three questions, where the brief aimed for none.** The snapshot is a publish, which the brief puts out of
  scope. The path-map order decides how many pull requests wait for Geoff, which is his call on his own time and
  on the review a credential change gets. The launch waiver was a question last round, and its cause is still
  open.
- **The docs after the live run, and the help line after the docs.** The live run can still change a sentence
  (the label of Cloudflare's switch, a time), and a page or a help line that lands first would describe a run
  that hadn't passed. `L` carries a `Result:` line that the two docs tasks and `live-unhide` check (section 10).
- **Two proof files.** `P` holds the look and `L` the live run, since they are two approvals at two times, and a
  merge can stand for one approval only.
- **The `Exempt:` paths.** `src/tests/**` and `scripts/lab/**` repeat what Geoff approved on 2026-12-24. Two are
  new: `docs/decisions/**` in `live-records`, where nine files of approved text are copied word for word and are
  far past 400 lines; and the two lockfiles in `live-cf-run` and `live-gh-secret`, which a dependency change
  rewrites by machine.
- **`live-records` counts from `<base>`.** Its goal says "16 more than at `<base>`" and "the next free number",
  so a condition or a record that merges before the start needs no edit to the spec.
- **Three holds on `live-transport`.** `live-cf-session`, `live-cf-token`, and `live-seed` each hand a secret to
  the scrubber of `scrub.ts`, so they hold on the task that writes it. Each already waits on `live-cf-run`, which
  takes longer, so the hold lengthens no path.
- **Two stale names left for the closeout.** `approve-install-all` in `schema/cairn-setup-event.schema.json` and
  `scripts/gate/grade.mjs`, and `APP_NAME` in `scripts/gate/sweep.mjs`, sit in paths no task of this round may
  change (`schema/**` by this spec's rule, `scripts/gate/**` by the Ask-only list). The closeout files both.

Three checks the brief or the skill names didn't run, because this session may dispatch no subagent: the
no-context reader, `register-check`, and a second fact-check of the two files. `vale` and `tellgrader` ran on
both files. No provider was called and no account was signed in to. The probe copy is removed.
