// cairn-cms: the rows of a setup run. The Progress screen draws them and a plan lists them, so a person and an
// agent read the same steps in the same order.
import type { ProgressStep } from '../term/progress-state.js';

/** The rows of a run in order, each with the step that ends it. */
export const STEP_ROWS = [
  { id: 'cloudflare', label: 'Create the database, storage bucket, and email', lastStep: 'email' },
  { id: 'app', label: 'Create the repository and the GitHub App', lastStep: 'app' },
  { id: 'app-install', label: 'Install the app on the repository', lastStep: 'app-install' },
  { id: 'files', label: 'Write the site files', lastStep: 'commit' },
  { id: 'build', label: 'Build the site', lastStep: 'build' },
  { id: 'migrate', label: 'Set up the database tables', lastStep: 'migrate' },
  { id: 'deploy', label: 'Deploy the site', lastStep: 'deploy' },
  { id: 'https', label: 'Connect your address', lastStep: 'https' },
  { id: 'deploy-token', label: 'Store the deploy token in GitHub', lastStep: 'deploy-token' },
  { id: 'push', label: 'Push the site to GitHub', lastStep: 'workflow' },
  { id: 'owner', label: 'Create your sign-in', lastStep: 'owner' },
  { id: 'cleanup', label: 'Finish', lastStep: 'cleanup' },
] as const satisfies readonly (ProgressStep & { readonly lastStep: string })[];
