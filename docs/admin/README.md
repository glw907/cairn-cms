# Set up and run a cairn site

A person who is comfortable pasting a command into a terminal and following written steps exactly can set up and run a cairn site without writing code. The setup command, `npm create cairn-site`, does the work, and you run it in a new, empty folder. Setup has been tested on Linux only. Before you run it, get the accounts and the domain that [Before you start](./before-you-start.md) lists. These pages explain what setup does, state what it costs, and explain how to resume a setup that stopped.

If you write content on a site that someone else set up, you want the editors' help instead, which opens from the admin's **Help** link. If you build custom screens or features on cairn, start from the [cairn repository](https://github.com/glw907/cairn-cms), whose README routes a developer.

## Pick the page that fits

The following table routes you by what is happening now.

| Your situation | Read |
| --- | --- |
| You're deciding whether to set up a site | [Before you start](./before-you-start.md) |
| You want to try cairn before you open any account | [Try cairn on your computer](./create-your-site.md#try-cairn-on-your-computer) |
| You're setting up for the first time | The numbered pages in the next section, in order |
| You want a coding agent to set up the site | [Set up a site with an agent](./set-up-with-an-agent.md) |
| A setup run stopped | [Recover a setup that stopped](./setup-recovery.md) |
| Something looks wrong | [First commands](#when-something-looks-wrong), on this page |
| A `cairn doctor` check failed | [Check that your site works](./is-it-working.md) |
| You want to turn a feature such as search on or off | [Turn site features on or off](./site-features.md) |
| The live site misbehaves | [Troubleshoot a live site](./troubleshooting.md) |
| You want to know how the site deploys, or move it to Cloudflare's own builds | [Deploys](./deploys.md) |

## Set up a site in order

1. [Before you start](./before-you-start.md) covers what you end up owning, what it costs, and what a developer still has to do.
2. [Create your site](./create-your-site.md) takes you from nothing to a live site with you signed in.
3. [Own your domain](./own-your-domain.md) gets a domain you already own onto Cloudflare before setup, and explains what sign-in email does to your domain's mail.
4. [Invite editors](./invite-editors.md) adds the people who will write on the site.

## When something looks wrong

Run these commands first, from a terminal in the site's folder. If the folder is a fresh copy of the repository, run `npm ci` once before them.

1. Check the site's configuration:

   ```
   npx cairn doctor
   ```

   Each failure prints a link to the section of [Check that your site works](./is-it-working.md) that covers it.

2. If someone has changed the site's code, check it against cairn's design rules:

   ```
   npm run check:cairn
   ```

   This builds the admin's style sheet and then runs `cairn audit`. Each finding names a file and a line. Hand the report to the developer who made the change.

If both pass and the live site still does something wrong, [Troubleshoot a live site](./troubleshooting.md) goes by what you see.

## Also in this track

- [Set up a site with an agent](./set-up-with-an-agent.md) covers the run when a coding agent does it and you approve the steps in your browser.
- [Setup reference](./setup-reference.md) lists the names, files, steps, and exit codes of setup.
- [Site record reference](./site-record.md) lists every field of `cairn-site.json`, the file that holds the facts a site's setup recorded.
- [Turn site features on or off](./site-features.md) explains the `features` list and what `cairn update` does with it.
- [Deploys](./deploys.md) explains how the site deploys and how to move it to Cloudflare's own build service.
- [Suggested plugins](./suggested-plugins.md) lists the Claude Code plugins a new site offers and how to install them.
- [Rotate the GitHub App key](./rotate-the-github-app-key.md) replaces the key your site signs its commits with.
- [Credentials](./credentials.md) says where setup keeps each secret and when it deletes it.
