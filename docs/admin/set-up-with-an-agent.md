# Set up a site with an agent

A coding agent can set up a cairn site from start to finish. The agent makes two calls. The first checks the owner's answers and writes a plan, and the second creates the site from it. The owner answers questions, says yes to the plan, and approves a few pages in the browser.

On this page, *you* are the agent, and *the owner* is the person whose accounts hold the site. Setup is tested on Linux only. If you own the site, give this page to your agent, or follow [Create your site](./create-your-site.md) to run setup yourself. After the first command has installed cairn in a folder, `npx cairn help agents` prints this page there, and the pages it links to are in `node_modules/@glw907/cairn-cms/docs/admin`.

## Prerequisites

The owner needs each of these before you start, and [Before you start](./before-you-start.md) explains them:

- A personal GitHub account, because setup can't use an organization's repository
- A Cloudflare account that has a domain and the Workers Paid plan, where the owner has the Super Administrator or API Token Provisioning role
- A computer with a desktop, a browser, Git, a keychain, and Node.js 24 or later

Run every command on that computer. Setup opens pages in its browser, so it can't create a site over SSH. It also serves one page from a local port. Setup can't work in a sandbox that blocks the network or hides local ports from the browser. Try the command with your usual settings first, because they may already run it outside the sandbox.

## Know which steps are the owner's

You collect the answers, run the commands, and pass on what setup says. The owner signs in and approves. Never type a password, a code, or a token for the owner, and never open or fill in a page that's waiting for them.

Setup doesn't give you the owner's first sign-in link. It opens the link in the owner's browser.

## Ask the owner for the answers

List the kinds of site, the themes, and the other fixed choices by running a dry run with no answers in a new, empty folder:

```bash
npm create cairn-site -- --dry-run
```

It exits 2, because the answers are missing, and prints the choices to stderr. To read about every option, use `--help` in place of `--dry-run`. A dry run contacts neither Cloudflare nor GitHub. In a new folder, the command first installs cairn from npm.

Ask for everything in one message, and don't choose for the owner. Say that setup needs about ten minutes of their attention at the computer. Each answer is an option:

| Option | What to ask |
| --- | --- |
| `--name` | What is the site called? Setup names the repository and the Cloudflare resources after it. |
| `--kind` | Which kind of site is it? |
| `--theme` | Which theme? Each theme goes with one kind of site. |
| `--theme-option` | Which of the theme's choices, such as `colors=navy`? Repeat the option for each choice. One you leave out takes the theme's first value. |
| `--address` | What address? It must be on a domain in the owner's Cloudflare account. |
| `--email` | Which email address signs in first? |
| `--ai` | Can AI companies use the site's content to train their models? Use `invite` for yes and `decline` for no. |
| `--account` | Leave this out unless the plan asks for it. It takes a Cloudflare account ID. |

## Write the plan

The plan call needs the owner at the computer, because it can wait for them to sign in to Cloudflare. It creates nothing in their accounts.

1. Stay in the same folder. Setup writes the site there, and accepts only the files that npm and an earlier plan put there. Empty folders, such as the `.claude` folder that Claude Code can leave, don't stop it.
2. Tell the owner that a Cloudflare page is about to open.
3. Run the plan in the background, with the owner's answers. Run the command by itself, with no `cd`, `env`, pipe, or redirect, because the background task keeps the output. For example:

   ```bash
   npm create cairn-site -- --plan --name "Juniper Creek Trails" --kind organization --theme pennant --theme-option colors=navy --address www.example.com --email owner@example.com --ai decline
   ```

4. Follow the output as [Read the events](#read-the-events) describes, and pass on the Cloudflare sentence when it arrives.

The last line has the kind `planned`, and its `path` field names the plan file, which is `plan.json` in the `.cairn` folder. If the sign-in reaches several Cloudflare accounts, the call exits 2 and lists them. Ask the owner which to use, and run the plan again with `--account`.

## Get a yes to the plan

The `planned` event has a `review` list, and each entry has a `label` and a `value`. Show the owner every entry word for word, and wait for a yes. The list includes what the deploy token can reach, which is every Worker and database in the Cloudflare account.

To change an answer, run `--plan` again with the new one. Don't edit the plan file, because setup refuses a plan that changed.

## Create the site

Run this call in the background too, by itself and with the longest time limit you can set. Read each line as it arrives:

```bash
npm create cairn-site -- --apply <plan>
```

Replace `<plan>` with the `path` from the `planned` event.

The owner's approvals come early in the run. Later, setup can wait up to 15 minutes for the site to answer at its address, and up to 10 more for GitHub's first deploy. No `waiting` event marks those waits, so a quiet run isn't a stuck one.

Don't open or look up the site's address before the run ends. A computer can remember that an address had no answer, and the owner's first visit then fails.

## Read the events

`--plan` and `--apply` print one JSON object per line on stdout. npm can print lines of its own first, so skip any line that isn't JSON. Setup also writes its messages for a person to stderr. The `kind` of each event says what to do:

| `kind` | What to do |
| --- | --- |
| `step_started`, `step_done` | Nothing. The `step` field names the step. |
| `waiting` | Show the owner the `sentence` at once, word for word. |
| `resumed` | Nothing. Setup is continuing an earlier run. |
| `step_failed` | Show the owner what the `failure` field says. The run is over. |
| `planned` | Show the owner the `review`. The plan is written. |
| `summary` | Tell the owner that the site is live. |

`--dry-run` prints one JSON plan, over several lines, instead of events. These calls always print JSON, so `--json` adds nothing.

## Pass on each wait

A `waiting` event means that setup has stopped for the owner. Setup opens the page itself. The `waiting` field names the approval:

| `waiting` | What the owner does | Time limit |
| --- | --- | --- |
| `approve-cloudflare` | Signs in to Cloudflare, checks the code, turns on **Account API Token Provisioning**, and approves | About 5 minutes for each code, and up to three codes |
| `approve-create-repository` | Creates the empty repository | 15 minutes, together with creating the App |
| `approve-create-app` | Creates the GitHub App | The same 15 minutes |
| `approve-install-repo` | Installs the App on that repository only | 15 minutes |

A new Cloudflare code comes as a new event, so show the newest sentence. The first wait belongs to `--plan`, and `--apply` repeats it only when the sign-in has ended.

If no page opened for Cloudflare, the owner can go to the address in the sentence. The address in a GitHub sentence shows only a note to run the command again when the owner opens it by hand. In that case, stop the run and [continue it](#continue-a-run-that-stopped).

## Use a Cloudflare token

The owner can set a Cloudflare API token in the `CAIRN_CF_SETUP_TOKEN` environment variable in place of the Cloudflare sign-in. The [setup reference](./setup-reference.md#environment) lists the permissions it needs. Never ask for the token's value, print it, or put it in a command. Set the variable for both calls, because a call without it uses the Cloudflare sign-in. The GitHub approvals stay the same. With the token, `--plan` can also run over SSH, but `--apply` can't.

## Continue a run that stopped

Check that the earlier run has ended, because two runs in one folder can clash. After a `step_failed` event, settle what its `failure` field names. [Recover a setup that stopped](./setup-recovery.md) covers each stop.

- If `--plan` stopped, run it again. When the failure calls for a different answer, such as another name, ask the owner for it. Then get a yes to the new plan.
- If `--apply` stopped, run the same command in the same folder. Setup continues from the first step that isn't done. Do this after a time limit cuts the call off, too.
- If `--apply` stopped because a name or an address is taken, ask the owner for another and run `--plan`. When `--plan` exits 2 because setup has started, keep the answers, settle the failure, and run the same `--apply`.

The exit code says how a call ended:

| Code | Meaning |
| --- | --- |
| 0 | The site is live, or the plan was printed or written. |
| 1 | An approval timed out, a step couldn't finish, or the call ran over SSH. |
| 2 | An option, an answer, or the plan file can't be used, or `--plan` ran in a folder where setup has started. The message is on stderr. |
| 130 | Ctrl+C or another stop signal ended the run. |

## Verify the finished site

A finished run ends with a `summary` event and exits 0. Check the result in this order:

1. Read the lines on stderr just before the `summary` event. They list anything that needs the owner's attention and what setup left in place. Pass them on.
2. Show the owner the `sentence` in the `summary` event. It says where the admin is and how to sign in.
3. In the site's folder, run `npx cairn doctor`. [Check that your site works](./is-it-working.md) explains each result.

If the run stopped after the Cloudflare sign-in and the owner won't continue it, `npx cf auth delete cairn-setup` signs the computer out.

The folder now holds a working copy of the owner's repository. To change the site, read the skills that cairn installs in `node_modules/@glw907/cairn-cms/skills`, starting with `cairn-extending-a-site`.

## See also

- [Setup reference](./setup-reference.md) lists the names, files, and steps of setup.
- [Suggested plugins](./suggested-plugins.md) covers the Claude Code plugins for a cairn site.
- [Deploys](./deploys.md) explains how the site deploys after setup.
- [Invite editors](./invite-editors.md) adds the people who write on the site.
