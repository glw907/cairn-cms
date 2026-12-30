# Deploys

The `cairn` command is being rebuilt inside the `@glw907/cairn-cms` package, and the commands on this page don't run until it ships.

A site that `cairn new` sets up deploys itself each time a commit reaches the repository's default branch. A GitHub Actions workflow in the repository runs the deploy, using a token that setup stores as a repository secret. This page shows how to read a deploy's result, recover from a failed first deploy, and move the site to Workers Builds, Cloudflare's build service, by hand. It also explains how the deploy works and what limit a busy site can reach.

The page is for the person who owns the site's repository. Reading the page needs no code, and the move to Workers Builds needs access to the Cloudflare dashboard and the repository's settings on GitHub. For a run that stopped before the site went live, read [Recover a setup that stopped](./setup-recovery.md).

## How the site deploys

The workflow is a file named `deploy.yml` in your repository's `.github/workflows` folder. It runs on every push to the default branch and nowhere else. Each run does the following in one job:

1. Installs the exact dependency versions that the repository's `package-lock.json` file lists, and doesn't run the scripts that a package can include to run at install time. The run fails if that file is missing or doesn't match `package.json`.
2. Runs the site's checks.
3. Builds the site.
4. Applies the database migrations to the site's sign-in database (D1).
5. Deploys the Worker, the part of your site that runs on Cloudflare.

A push that arrives while a deploy is running cancels that deploy, and the newer push deploys instead. Only the last two steps use the deploy token, so the install, the checks, and the build never hold it.

A publish from the admin commits to the repository, and a commit on the default branch starts a deploy. The live site changes when the run finishes, not when you select Publish.

### Know what the deploy token can do

The deploy token is a Cloudflare API token that setup creates in your account, named `cairn-deploy-` followed by the site's name in the same short form as your repository's name. It has two permissions, Workers Scripts Write and D1 Write, on that one account. The dashboard shows Write as Edit. Both permissions cover the whole account, so the token can change every Worker and database in it. It never expires.

Setup stores the token as the repository secret `CLOUDFLARE_API_TOKEN` and keeps no copy.

If you ran setup with a token of your own in `CAIRN_CF_SETUP_TOKEN`, setup checked that token first and never stored it. Setup still created the deploy token, and that is the only token it stored on GitHub.

To revoke the deploy token, delete it from your [account API tokens](https://developers.cloudflare.com/fundamentals/api/get-started/account-owned-tokens/) in the Cloudflare dashboard. The live site keeps running, but each later deploy fails until the secret holds a new token with the same two permissions.

## Read a deploy's result

The admin shows no deploy status, though the site's GitHub App holds read access to Actions. To see whether the most recent deploy worked:

1. On GitHub, open your site's repository.
2. Select **Actions**.
3. Select the most recent run of the `deploy` workflow.

A green check means the Worker deployed. A red cross means it didn't, and the run's log shows which step failed.

## Handle a failed first deploy

Setup runs the first deploy from your computer, before it pushes the site to GitHub.

If this deploy fails, setup stops and shows the error. To recover:

1. Check that the account is on the Workers Paid plan, which costs $5 a month. Every cairn site needs it, and setup can't read your plan.
2. Fix what the error names. If you can't tell what it means, send it to a developer.
3. Run `npx cairn new` again in the same folder. Setup continues from the deploy.

The first deploy gives the Worker the GitHub App's key from the file `app-key.json`, in the site's `.cairn` folder. It never takes the key from your shell, so a `GITHUB_APP_PRIVATE_KEY_B64` variable that is set there for another site has no effect.

After that deploy, setup pushes the site to GitHub. The push starts the workflow's first run, and setup waits up to 10 minutes for it. If that run fails, setup continues, because the site is already live. The last screen says that the run failed, or is still going, and links to it. If it failed, [read the run's log](#read-a-deploys-result) and fix the cause before you publish. Each publish reaches the live site through the same workflow.

## Know the free deploy allowance

GitHub's free plan includes a monthly amount of Actions compute for private repositories, and a deploy draws from it. GitHub states the amount as $12 of compute, which covers about 2,000 minutes on a standard Linux runner. At about three minutes a deploy (an estimate), that covers roughly 650 deploys a month. Standard runners in a public repository don't draw from the allowance. GitHub's [Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions) page has the current amounts for each plan.

When a private repository uses up the allowance, GitHub blocks further runs if the account has no payment method on file. With a payment method, GitHub bills the extra usage. A blocked deploy resumes when the month's allowance resets.

A site that publishes often can reach this limit. The remedy is to move the deploy to Workers Builds, whose Workers Paid plan includes 6,000 build minutes a month and bills each extra minute at $0.005. [Cloudflare's limits and pricing page](https://developers.cloudflare.com/workers/ci-cd/builds/limits-and-pricing/) has the current numbers. Every cairn site already pays for Workers Paid.

## Move the deploy to Workers Builds

Workers Builds is Cloudflare's service for building and deploying a Worker from a Git repository. After you connect it, Cloudflare runs the build and the deploy on each push to the branch you choose. This move is optional, and a site works without it. Do it by hand in the dashboard, since setup doesn't do it for you.

### Before you begin

You need the following:

- Owner access to the site's Cloudflare account, and administrator access to the repository on GitHub.
- A moment when no deploy is running, so the two services don't deploy together.

### Create a deploy token

Workers Builds deploys with an API token. Its **Create new token** option makes a token with Account Settings read, Workers Scripts edit, Workers KV Storage edit, and Workers R2 Storage edit permissions, with no D1 permission. A site that applies migrations needs D1, so make your own token instead. Cloudflare's [build configuration](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/#api-token) page says Workers Builds supports only user tokens.

1. In the Cloudflare dashboard, open **My Profile**, and then **API Tokens**.
2. Create a custom token with the Workers Scripts, D1, and Workers R2 Storage account permissions, each at the edit level. Under **Account Resources**, limit the token to the one account that holds the site.

Every build can read this token, so anyone who can push to the branch can read it. Keep it narrow.

### Connect the repository

1. In the Cloudflare dashboard, go to **Workers & Pages**.
2. Select your site's Worker. Its name is `worker.name` in the site's `cloudflare.config.ts`.
3. Select **Settings**, and then **Builds**.
4. Select **Connect**, and follow the prompts to authorize Cloudflare's GitHub App and choose your site's repository.
5. Set **Git branch** to the repository's default branch. Cloudflare fills in `main`, and your repository's default may differ.
6. Set **Build command** to `npm run build`.
7. Set **Deploy command** to `npm run migrate:remote && npx cf deploy --prebuilt`. Like the Actions workflow, it applies the database migrations and then deploys the build that the build command made. Cloudflare's [build configuration](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/#deploy-command) page documents the deploy command.
8. Under **API token**, select the token you made.
9. Save, and then push a commit to the default branch to start a build.

Keep the Worker's name in the dashboard equal to `worker.name` in `cloudflare.config.ts`, which Cloudflare's [build configuration](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/) page lists as a place a Worker's name lives. Setup deployed the Worker under that name, so they already match unless you edited one of them.

### Switch off the Actions workflow

Left on, the workflow and Workers Builds would both deploy the same commit, so switch the workflow off once a Workers Builds deploy has succeeded.

1. Turn off the `deploy` workflow, as [GitHub's workflow documentation](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/disable-and-enable-workflows) describes. Alternatively, delete the file named `deploy.yml` in the `.github/workflows` folder and commit the deletion.
2. Optional: In the repository's settings, delete the secret `CLOUDFLARE_API_TOKEN`.
3. Optional: In the Cloudflare dashboard, open the account's API tokens and delete the deploy token, which is named `cairn-deploy-` followed by the site's name.

### Verify the move

1. Push a small commit to the default branch.
2. In the Cloudflare dashboard, open the Worker's **Deployments**, and confirm a new deployment from that commit.
3. On GitHub, confirm the push started no run of the `deploy` workflow.
4. Publish a change from the admin, and confirm the live site shows it.

## If something fails

A Workers Builds failure appears in its build log in the Cloudflare dashboard, under the Worker's **Builds**. A build that fails on the database step usually means the token lacks the D1 permission. [Troubleshoot a live site](./troubleshooting.md) covers a site that deployed and misbehaves.

## See also

- [Set up a site with an agent](./set-up-with-an-agent.md) runs setup from flags and a plan file.
- [Own your domain](./own-your-domain.md) puts the site on a domain you own.
- [Credentials](./credentials.md) says which secrets setup stores and when it deletes them.
