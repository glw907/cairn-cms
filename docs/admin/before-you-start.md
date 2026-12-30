# Before you start

Setting up a cairn site takes accounts you own, a domain on Cloudflare, and one paid plan. This page is for someone deciding whether to set a site up, getting ready to run setup, or inheriting a site that someone else set up. It leaves the setup itself to [Create your site](./create-your-site.md).

## What you end up owning

You create a GitHub repository and a GitHub App from pages that setup opens. Setup creates the Cloudflare resources and connects your domain. All of it is in accounts you own.

```mermaid
flowchart LR
  accTitle: Diagram of the assets a setup run leaves in your accounts
  accDescr: Setup sits outside a group of assets that it creates, connects, or walks you through creating. They are the GitHub repository, the GitHub App, the Cloudflare resources (one Worker, one database, and one bucket), and the domain you already have on Cloudflare. The group is labeled as yours, not cairn's.

  tool["Setup"]

  subgraph yours["Yours, not cairn's"]
    repo["GitHub repository<br/>your content, as markdown"]
    app["GitHub App<br/>created for this site"]
    cf["Cloudflare resources<br/>1 Worker, 1 database, 1 bucket"]
    domain["Domain<br/>already on Cloudflare"]
  end

  tool -->|walks you through| repo
  tool -->|walks you through| app
  tool -->|creates| cf
  tool -->|connects| domain
```

*Everything in the group stays in your accounts after setup finishes.*

- Your GitHub repository holds the site's code and everything anyone writes. You choose whether it's private when you create it.
- A GitHub App commits on your writers' behalf, so your writers don't need GitHub accounts.
- Your Cloudflare account holds three resources. Your site runs on one Worker, the part of Cloudflare that serves your pages. One storage bucket holds images. One database records who may sign in.
- Your domain serves the site. Setup connects it, and you keep it.
- A deploy token lets GitHub deploy the site. It can change every Worker and every database in the Cloudflare account, and it doesn't expire. GitHub holds it as a secret of your repository.

The names come from your site's name, and setup never adds a suffix to one that's taken. [Setup reference](./setup-reference.md#names) lists them.

Setup also leaves a working copy of the site in the folder where you ran it.

Every entry is a markdown file in the repository, and no database holds content that only cairn can read. Cloning the repository takes every entry with you. Uploaded images live in the storage bucket, so leaving with everything also means copying the bucket's contents from your Cloudflare account.

## What you need on your computer

Setup runs on the computer where you use your browser. Have these ready:

- A desktop session with a browser and a terminal window. GitHub sends each approval back to the computer that runs setup, so setup refuses to run over SSH.
- [Git](https://git-scm.com/downloads).
- [Node.js](https://nodejs.org) 24 or later.
- A keychain that your desktop session unlocks. Cloudflare's `cf` tool keeps your Cloudflare sign-in there while setup runs. On Linux, this is your desktop's keyring, which must support the Secret Service, the standard way for programs to store passwords.
- An internet connection. Setup downloads the site's packages from npm.
- An empty folder. Setup writes the site there, and it stops when the folder holds anything other than the files npm adds with cairn.

## What you need on GitHub

Setup needs a personal [GitHub account](https://github.com/signup). You create the repository in that account during the run. An organization's repository isn't supported.

## What you need on Cloudflare

Have each of these ready before you start. Setup checks the domain right after you sign in to Cloudflare, and it stops there when the account has none that is active.

- A [Cloudflare account](https://dash.cloudflare.com/sign-up). To create the deploy token, you need to be a Super Administrator of the account or have its API Token Provisioning role.
- The Workers Paid plan, $5 a month, turned on from [your account's Workers plans page](https://dash.cloudflare.com/?to=/:account/workers/plans). A cairn site needs it from its first deploy. Setup doesn't check the plan, so confirm it yourself. [What it costs](#what-it-costs) covers how Cloudflare bills it.
- A domain that is active on Cloudflare. Setup has no `workers.dev` path, because sign-in links go out by email and Cloudflare sends email only from a domain on your account. You can [register a domain with Cloudflare](https://developers.cloudflare.com/registrar/get-started/register-domain/), or [add a domain you already own](https://developers.cloudflare.com/dns/zone-setups/full-setup/setup/). Adding one changes its nameservers, and Cloudflare can take hours to mark it active. Wait until it shows **Active** before you run setup. [Own your domain](./own-your-domain.md) covers the existing records and the email that come with a domain you add.

## What it costs

Two things cost money.

- Cloudflare's Workers Paid plan costs $5 a month. A cairn site needs it from its first deploy. Cloudflare bills it once per account, so a second site on the same account adds nothing ([Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/), as of 2026-08-11).
- A domain name costs about $10 to $15 a year for the common endings. You pay Cloudflare or your registrar. Cloudflare sells domains at cost and shows the exact price before you pay ([Cloudflare Registrar](https://www.cloudflare.com/products/registrar/), as of 2026-08-11). A domain you already own costs nothing new.

The plan and a year of domain renewal come to about $6 a month for a small site on its own domain. The database, the storage bucket, and the GitHub repository cost nothing at this size.

Each publish deploys the site through GitHub Actions. GitHub's free plan includes $12 of Actions use a month for private repositories, about 2,000 minutes on its standard Linux runner ([GitHub's Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions), as of 2026-12-30). In a test run of setup in December 2026, the first deploy on GitHub took 1 minute 14 seconds.

One item is unconfirmed. Connecting your domain issues a certificate for it, and Cloudflare doesn't say whether the plan includes that certificate or charges for it as an add-on. Your first bill shows which.

## What a second writer needs

Everyone other than you signs in through a link sent to their email address, and setup turns on the sending for you. It adds your site's address to Cloudflare's email sending. It also emails you a short note, so you can see that the site's mail arrives.

Workers Paid includes 3,000 outbound emails a month, and Cloudflare charges $0.35 per 1,000 beyond that ([Email Service pricing](https://developers.cloudflare.com/email-service/platform/pricing/), as of 2026-10-31).

[Invite editors](./invite-editors.md) takes over from there. If your domain already carries mail for other services, read [Own your domain](./own-your-domain.md#turn-on-sign-in-email) before you run setup.

## What needs a developer

You do everything in the preceding sections yourself, without writing code. Rotating the App's private key is a terminal task you can also do yourself, and [Rotate the GitHub App key](./rotate-the-github-app-key.md) walks through it. Two jobs need a developer:

- Taking a new cairn release. The package's `MIGRATION-NOTES.md` carries the upgrade procedure and the steps a release adds, so hand a developer that file.
- Adding anything cairn doesn't ship, such as a custom admin screen or a second sign-in group. The [cairn repository](https://github.com/glw907/cairn-cms) is the link to hand a developer.

[Check that your site works](./is-it-working.md) routes several more conditions to a developer. Most of them appear only on a site that someone has customized or built by hand, and that page says which is which.

## Hand the site to a successor

Two accounts hold everything, GitHub and Cloudflare, and a domain registered at an outside registrar is a third account. To hand the site over, give the successor access in three places:

1. In GitHub, add them as a collaborator on the repository.
2. In Cloudflare, add them as a member of your account.
3. In the admin, add them as an owner. [Invite editors](./invite-editors.md) shows how.

## See also

- [Create your site](./create-your-site.md) runs the setup.
- [Own your domain](./own-your-domain.md) covers the domain's existing records and the sign-in email.
- [Check that your site works](./is-it-working.md) explains each readiness result.
- [Set up with an agent](./set-up-with-an-agent.md) is the same setup run through a coding agent.
