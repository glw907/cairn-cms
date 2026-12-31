# cairn

cairn is an editor-first, git-backed content management system (CMS) for SvelteKit sites on Cloudflare, and a toolkit a developer extends for an organization. It is free, MIT-licensed code.

To create a site, run the setup command in a new, empty folder:

```
npm create cairn-site
```

Setup needs a GitHub account, and a Cloudflare account with a domain and the $5-a-month Workers Paid plan. [Before you start](./docs/admin/before-you-start.md) lists everything to have ready. To look around first with no account, [run the example site on your computer](./docs/admin/create-your-site.md#try-cairn-on-your-computer). Setup and the example site have been tested on Linux only.

## Where to start

- **Deciding whether cairn fits?** [Why cairn](./docs/why-cairn.md) gives the trade-offs, and
  [Architecture](./docs/architecture.md) gives the shape of the system, its security model, and how it
  works with Claude Code.
- **Writing in a cairn site?** [The editor help](./docs/editors/README.md) begins at [Welcome to the editor](./docs/editors/welcome.md).
- **Setting up and running a site?** [The admin guide](./docs/admin/README.md) begins with [Before you start](./docs/admin/before-you-start.md).
- **Building on cairn?** Each export's doc comment, shipped in the package's type declarations,
  carries its contract, and [the packaged skills](./skills/) teach each job. A site that uses Claude
  Code imports [`claude/CLAUDE.md`](./claude/CLAUDE.md).
- **Working on cairn itself?** [CONTRIBUTING](./CONTRIBUTING.md) maps the repository and how a
  change lands.

## The admin

![Screenshot of a post open in cairn's editor: markdown text under a formatting toolbar, beside a sidebar of the site's screens.](./docs/assets/admin-editor.png)

*An editor writes in markdown and selects **Preview** to see the post as the public site shows it. The sidebar also lists the screens a developer adds, such as **Signups** in this example site.*

## What cairn is

cairn's premise is that the people who write an organization's content often know what the
organization needs next. A developer who builds on the editors' admin, instead of a separate app
beside a CMS, can add those ideas to the same place the editors already work. A screen a
developer adds, such as a roster or an event calendar, mounts inside the admin, uses the admin's
components, and sits behind the same sign-in.

cairn ships the editor, the admin frame, and the points where a developer's code plugs in. The
developer writes the rest, such as member signups, registration, or reservations. cairn models no
content database and ships two roles, owner and editor. Each site brings its own `render`, the
function that turns an entry's markdown into a public page, so cairn dictates no design. Every
content type is a set of markdown files with declared fields, not an open-ended collection model.

## Content and storage

Content is markdown, committed to the site's GitHub repository, in content types you declare
(Posts and Pages are available when a site starts, and you can add more). A save holds on a
per-entry branch. Publishing copies it to the default branch with the editor as commit author,
through a GitHub App, a bot identity that setup creates for the site. The site then
deploys the way any push already does.
Editors sign in from an emailed link, with no GitHub account and no password, write in a markdown
editor with a preview rendered through the exact function the public site uses, and never see
the branch or commit mechanics underneath. Content is markdown in your repository and media is in
your bucket in R2, Cloudflare's file storage, so leaving cairn means cloning the repository and
copying the bucket.

## Why this stack

cairn commits fully to SvelteKit, Cloudflare, and GitHub, with no layer trying to hide any of the
three. SvelteKit holds the public site and the admin in one app. Cloudflare runs it as one Worker,
a program on Cloudflare's network, with a database, a bucket, and mail in one account. GitHub holds
the content, where the diff, blame, and review tools of git already work. The admin is built in DaisyUI and Tailwind, the idiom a
developer's screens extend it in.

## Start a site

`npm create cairn-site` asks a few questions, then puts a working site on your domain with you signed
in as its owner. You choose an organization's site or a blog, in one of cairn's themes, and restyle it
or replace it from there. [Create your site](./docs/admin/create-your-site.md) follows the run screen
by screen.

A coding agent can run setup while you approve the steps in your browser. The cairn plugin for Claude
Code carries the skill that teaches it how:

```
claude plugin marketplace add glw907/cairn-cms
claude plugin install cairn@cairn
```

[Set up with an agent](./docs/admin/set-up-with-an-agent.md) covers the run, for Claude Code or any
other agent.

To add cairn to an existing SvelteKit app, follow
[the adopt-cairn reference](./skills/cairn-extending-a-site/references/adopt-cairn.md) in the
`cairn-extending-a-site` skill, from `npm install @glw907/cairn-cms` to a production deploy.

## When something looks wrong

Run these two commands first, in the site's folder:

- `npx cairn doctor` checks the site's configuration. Each failure links to its fix in
  [Check that your site works](./docs/admin/is-it-working.md).
- `npx cairn audit` checks the site's admin screens and theme against cairn's design rules. It matters
  once a developer has changed the site's code.

If both pass and the live site still misbehaves, read
[Troubleshoot a live site](./docs/admin/troubleshooting.md).

## Where cairn stands

cairn is pre-1.0. Its public surface is narrow and tiered, and a break before 1.0 is disclosed
in the changelog and the migration notes.

- [CHANGELOG](./CHANGELOG.md), for history.
- [Migration notes](./MIGRATION-NOTES.md), for upgrade steps.
- [Security policy](./SECURITY.md), for reporting a vulnerability.
- [License](./LICENSE), MIT.
