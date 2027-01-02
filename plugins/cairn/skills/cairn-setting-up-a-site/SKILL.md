---
name: cairn-setting-up-a-site
description: Sets up a new cairn site with `npm create cairn-site`. Use when a person asks to create, set up, or start a cairn site, to continue a setup that stopped, or to run setup without a terminal. Not for changing a site that already exists; that is `cairn-extending-a-site`.
---

# Set up a cairn site

`npm create cairn-site` publishes a site from the person's GitHub repository and Cloudflare account, and opens its admin in their browser. You make two calls: `--plan` checks the answers and creates nothing, and `--apply` creates the site. Setup is tested on Linux only.

After the first call, `npx cairn help agents` prints the full guide. Read it before `--plan`. `--help` lists the options.

## Before the first call

1. Check that the person has a personal GitHub account, and a Cloudflare account with a domain and the Workers Paid plan. [Before you start](https://github.com/glw907/cairn-cms/blob/main/docs/admin/before-you-start.md) has the costs and what the computer needs.
2. Work on the computer whose browser the person uses. Setup refuses to run over SSH.
3. Make a new, empty folder, outside any clone of cairn-cms, and change to it in a separate call.
4. Run `npm create cairn-site -- --dry-run`. It exits 2 and lists every kind, theme, and theme choice on stderr.
5. Ask the person in one message for the name, kind, theme, theme choices, address, sign-in email, and whether AI companies can train on the content. The address must be on a domain in their Cloudflare account. Choose nothing for them. Setup needs about ten minutes of their time.

## How to run a setup call

- Run the call by itself, with no `cd`, `env`, pipe, or redirect.
- Use `run_in_background` and the longest limit you can set. The background task keeps the output.
- Start Monitor on that output at once. Don't end your turn before the first `waiting` event or the call's end.
- Run it without `dangerouslyDisableSandbox` first. Use it only when the sandbox blocks setup's network or hides its localhost page from the browser. If the person switched it off, ask them to add `npm create cairn-site *` to `sandbox.excludedCommands` ([sandboxing](https://code.claude.com/docs/en/sandboxing)).

## Plan

```bash
npm create cairn-site -- --plan --name "Juniper Creek Trails" --kind organization --theme pennant --theme-option colors=navy --address www.example.com --email owner@example.com --ai decline
```

- `--ai` takes `invite` or `decline`.
- When the sign-in reaches several Cloudflare accounts, the call exits 2 and lists them. Ask the person which one, then add `--account <id>`.
- The last event is `planned`. Show the person every `label` and `value` in its `review` list word for word, and wait for a yes.
- To change an answer, run `--plan` again. Never edit `.cairn/plan.json`: setup refuses a changed plan.

## Apply

```bash
npm create cairn-site -- --apply .cairn/plan.json
```

Each event is one JSON object per line on stdout. Skip any line that isn't JSON.

| `kind` | What to do |
| --- | --- |
| `step_started`, `step_done`, `resumed` | Nothing. |
| `waiting` | Show the person the `sentence` at once, word for word. |
| `step_failed` | Show the person the `failure` field. The run is over. |
| `planned`, `summary` | The call finished. |

The waits are `approve-cloudflare` (about 5 minutes for each code, up to three codes), `approve-create-repository` and `approve-create-app` (15 minutes together), and `approve-install-repo` (15 more). Show the newest Cloudflare code.

A quiet run isn't stuck. Setup can wait 15 minutes for the address to answer, then 10 for GitHub's first deploy, with no `waiting` event. Don't open, `curl`, or `dig` the address before `summary`: the computer can remember the missing answer and fail the person's first visit.

## When it stops

1. Read the exit code: 0 finished, 1 stopped or timed out, 2 refused an option, an answer, or the plan, and 130 ended by a stop signal such as Ctrl+C. For 2, the reason is on stderr.
2. Check that the earlier run has ended, and have the person settle what `failure` names.
3. If `--plan` stopped, run it again. If the failure calls for a different answer, ask the person, then get a yes to the new review.
4. If `--apply` stopped or a time limit cut it off, run the same command in the same folder. It continues from the first unfinished step.
5. If `--apply` stopped because a name or an address is taken, ask for another and run `--plan`. If that exits 2 because setup has started, keep the answers and run the same `--apply`.

## Hard rules

- Never type a password, a code, or a token for the person, and never open or click a page that's waiting for them.
- Never look for the sign-in link. Setup opens it in the person's browser.
- Never run `--apply` before the person says yes to the `review`.
- Don't check whether `CAIRN_CF_SETUP_TOKEN` or `SSH_CONNECTION` is set. Setup reads both, and uses a token it finds in place of the sign-in. Never print it.

## When it finishes

1. Pass on the stderr lines just before `summary`, which list what needs attention and what stays.
2. Show the person the `sentence` in `summary`.
3. Run `npx cairn doctor` and report the results.
4. Offer the [suggested plugins](https://github.com/glw907/cairn-cms/blob/main/docs/admin/suggested-plugins.md) that the site's `.claude/settings.json` names.
5. To change the site, use the skills in `node_modules/@glw907/cairn-cms/skills`, starting with `cairn-extending-a-site`.
