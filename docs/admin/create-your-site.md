# Create your site

You can use cairn on your computer before you open any account. This page starts there: you run cairn's example site, edit a post, and preview the change. It then takes you through setup, which puts a new site of yours on the web. Setup is a separate run that starts from an empty folder, so you can also go straight to [the live site](#prerequisites-for-the-live-site).

The page is for someone who is comfortable pasting a command into a terminal and clicking through a dashboard, and who writes no code. [Before you start](./before-you-start.md) covers what setup creates and what it costs. Everything on this page has been tested on Linux only.

## Try cairn on your computer

The example site is a complete cairn site with sample posts. It needs no GitHub, Cloudflare, or email account, and your edits stay on your computer. You need [Git](https://git-scm.com/downloads), [Node.js](https://nodejs.org) 24 or later, an internet connection for the downloads, and about 2 GB of free disk space.

### Start the example site

1. Open a terminal, and download cairn:

   ```
   git clone --depth 1 https://github.com/glw907/cairn-cms.git
   ```

2. Install cairn's packages:

   ```
   cd cairn-cms
   npm ci
   ```

3. Install the example site's packages:

   ```
   cd examples/showcase
   npm ci
   ```

4. Start the site:

   ```
   CAIRN_DEV_BACKEND=1 npm run dev
   ```

   The first part of this command turns on a practice version of the admin that needs no accounts. The site is ready when the terminal shows a line that starts with **Local**. You can ignore the messages above it. They include a warning about a missing `GITHUB_APP_PRIVATE_KEY_B64` and, on the first start, a block that says **Build failed with 1 error**.

5. In your browser, go to the address on that line, usually `http://localhost:5173/`. The example site is named Waymark.

Leave the terminal open while you use the site. The first load of each page can be slow. If one shows an error, reload it.

### Edit and preview a post

1. Add `/admin` to the address, as in `http://localhost:5173/admin`. The admin opens with you signed in as **Demo Editor**, and lists the posts.
2. Open **On trail mix and small comforts**.
3. Type a sentence at the end of the text.
4. Select **Save**. The admin confirms with a message that starts with **Saved**.
5. Select **Preview**. The post appears in the site's layout and colors, with your sentence in it.

The admin holds your edits in memory and discards them when you stop the site. If you select **Publish**, the admin accepts it, but the example site's public pages don't change.

### Stop the example site

- In the terminal, press Ctrl+C.

To use the site again, run the command from step 4 in the same folder. When you're done with it, delete the `cairn-cms` folder. Setup uses nothing from it.

## Prerequisites for the live site

A live site runs on accounts you own: a GitHub account holds its content, and a Cloudflare account runs it. The setup command, `npm create cairn-site`, creates the site, connects it to both accounts, deploys it, and signs you in as its owner. You answer a few questions in the terminal, sign in to Cloudflare, review the settings, and approve three pages on GitHub.

Have each of these ready before you start setup:

- A computer with a desktop, a browser, Git, and Node.js 24 or later. [What you need on your computer](./before-you-start.md#what-you-need-on-your-computer) explains each.
- A personal GitHub account. Setup doesn't support an organization's repository.
- A Cloudflare account on the Workers Paid plan, $5 a month. You need to be a Super Administrator of the account or have its API Token Provisioning role.
- A domain that is active on Cloudflare, registered there or added from another registrar. [What you need on Cloudflare](./before-you-start.md#what-you-need-on-cloudflare) covers both. If the domain already sends mail, read [Turn on sign-in email](./own-your-domain.md#turn-on-sign-in-email) first.

## Start setup

Setup writes the site into the folder where you run it.

1. Open a terminal on the computer where you use your browser.
2. Create an empty folder, and go to it:

   ```
   mkdir my-site
   cd my-site
   ```

3. Start setup:

   ```
   npm create cairn-site
   ```

   If npm asks to install `create-cairn-site`, press Enter. The command then installs cairn in the folder and opens setup.

4. Read the welcome screen, and press Enter.

The files that npm adds in step 3 are the only ones setup accepts in a new folder. Setup asks for everything on screen. If an earlier version of cairn left records on your computer, the welcome screen says so, and pressing Enter deletes them.

## Describe the site

Setup asks about your site one question at a time. Press Enter to accept an answer, or Esc to go back.

1. Enter the site name. Setup makes the names of your repository and your Cloudflare resources from it, so pick one that no Worker, database, or bucket in your account already uses.
2. Choose the kind of site. This sets your starter pages and the themes on offer.
3. Choose a theme, and answer any questions about it. Setup skips the theme when the kind of site has only one.
4. Under **AI crawlers**, choose **Block AI training** or **Allow AI training**. The choice doesn't affect search engines.

You can change each answer later, on the **Review the settings** screen.

## Sign in to Cloudflare

Setup opens a Cloudflare page in your browser and shows a code in the terminal. The code lasts five minutes, and pressing Enter after that gets a new one.

1. On Cloudflare's page, enter the code from the terminal.
2. Turn on **Account API Token Provisioning**. It's off by default, and setup needs it to create the token that deploys your site.
3. Approve the request, and return to the terminal.

If you leave that permission off, setup says so and asks you to sign in again. Cloudflare's `cf` tool keeps the sign-in in your computer's keychain while setup runs.

## Choose the address

The next screen sets where your site lives.

1. Choose the Cloudflare account. Setup asks only when your sign-in reaches several.
2. Choose the domain. The list shows the active domains in the account.
3. Enter the address. Use the domain itself, or a name under it such as `www.example.com`.

Setup refuses an address that already has an A, AAAA, or CNAME record, and asks for another. It never replaces a record it didn't make.

## Review the settings

The **Review the settings** screen lists your answers and the names of what setup is about to create. For a site named `My Site`, setup uses these names:

| Setting | Name |
| --- | --- |
| Repository | `my-site` |
| Worker | `my-site` |
| Database | `my-site-auth` |
| Bucket | `my-site-media` |
| GitHub App | `cairn-my-site` |

Setup never adds a suffix to a name that's taken. When Cloudflare already has a Worker, database, or bucket with one of these names, setup stops, and you choose another site name.

The **Deploy token** row shows what the token can reach, which is every Worker and every database in the Cloudflare account. It doesn't expire. GitHub holds it as a secret of your repository and uses it to deploy the site each time you publish.

1. Check **Sign-in email**. It starts as the email address of your Cloudflare account, and the admin sends your sign-in links there. If the row is empty, enter an address.
2. To change that address or an answer about the site, choose its row with the arrow keys and press Enter.
3. Choose **Create the site**, and press Enter.

## Approve three pages on GitHub

Setup first creates the database, the storage bucket, and the email sending in Cloudflare. It then opens a page in your browser. For a site named `My Site`, the title is **Set up GitHub for My Site**. That page lists three things to do on GitHub.

You have 15 minutes to create the App, and 15 more to install it. The App can read and write the repository's contents, workflow files, and secrets, and read its workflow runs.

1. Select **Create the repository**.
   1. Keep the name that setup filled in. If GitHub says it's taken, enter another, and setup uses that one.
   2. Choose who can see the repository.
   3. Leave it empty, with no README, license, or `.gitignore`.
   4. Create the repository.
2. Return to setup's page, and select **Create the GitHub App**. On GitHub, check the App's name and permissions, and create it. The admin saves your edits through this App.
3. On the install page that GitHub opens next, choose **Only select repositories**, select your new repository, and install the App.

When setup's page says that GitHub is set up, return to the terminal. If you install the App more widely, or on a repository that has files, setup removes the install and asks you to install it again.

## Watch setup run

The rest of the run needs nothing from you. Setup shows these twelve steps, and the first three are done by the time you return from GitHub:

1. Create the database, storage bucket, and email
2. Create the repository and the GitHub App
3. Install the app on the repository
4. Write the site files
5. Build the site
6. Set up the database tables
7. Deploy the site
8. Connect your address
9. Store the deploy token in GitHub
10. Push the site to GitHub
11. Create your sign-in
12. Finish

Your computer runs the first deploy, and GitHub runs every later one. Setup waits up to 15 minutes for the site to answer at its address. After the push, it waits up to 10 minutes for GitHub to deploy the site once.

While setup runs, the App's private key is in a file named `app-key.json`, in the `.cairn` folder inside your site's folder. Git ignores that file, and setup limits it to your user account. The last step deletes the file and signs this computer out of Cloudflare. Your site keeps its copy of the key as a Cloudflare secret.

## Sign in

Setup opens a sign-in link in your browser when the site is ready, and shows the same link in the terminal.

- In the browser, select **Confirm sign-in**.

Your site's admin opens, and you're signed in as the owner. The link works once, for 10 minutes. Setup also emails a short note to your sign-in email, so you can see that the site's mail arrives.

## Sign in again

Your session lasts 30 days. When it ends, or when you sign in from another browser:

1. Go to `/admin/login` on your address.
2. Enter your sign-in email.
3. Open the link that arrives, and select **Confirm sign-in**.

The link works once, for 10 minutes. A new site sends the mail from your own domain, and mail providers can delay mail from a domain with no sending history, so a first link can arrive late.

## Verify the finished site

The last screen, **Your site is live**, shows the address and lists what setup left in place. Check the result in this order:

1. Read anything under **Needs Attention**. [Recover a setup that stopped](./setup-recovery.md#settle-what-needs-attention) covers each line.
2. Open the address. The starter site loads.
3. Open `/admin` on the same address. You're signed in.
4. In the site's folder, run `npx cairn doctor`. [Check that your site works](./is-it-working.md) explains each result.

The folder is a working copy of your repository. Before you add a second writer, read [what a second writer needs](./before-you-start.md#what-a-second-writer-needs).

## If setup stops

Press Ctrl+C at any point to stop. Once you've chosen **Create the site**, setup saves its progress in the folder. To continue, run `npm create cairn-site` in the same folder. Setup shows how many of the twelve steps are done, and continues from the next one. If you stop before then, setup has created nothing in your accounts, and the next run starts with the questions.

[Recover a setup that stopped](./setup-recovery.md) covers each stop by what it says.

## See also

- [Setup reference](./setup-reference.md) lists the names, files, steps, and exit codes of setup.
- [Own your domain](./own-your-domain.md) covers a domain's existing records and the sign-in email.
- [Invite editors](./invite-editors.md) adds the people who write on the site.
- [Deploys](./deploys.md) covers how the site deploys, the free limit, and moving to Workers Builds.
- [Troubleshoot a live site](./troubleshooting.md) covers a live site that misbehaves.
