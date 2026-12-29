// cairn-cms: the pages setup serves on this computer while the owner approves the steps on GitHub. Each
// is one plain HTML document with system fonts, no script, and nothing loaded from elsewhere. A site's
// name, a repository's name, and an address all come from outside, so each is escaped where it's shown.
import { escapeHtml } from '../../../escape.js';

/** One page, with what it shows. An address in it is one setup built. */
export type LocalPage =
  | {
      /** The three approvals. */
      readonly kind: 'start';
      readonly slug: string;
      /** GitHub's page for a new repository. */
      readonly repositoryUrl: string;
      /** GitHub's page for a new app, which takes the manifest as a posted form. */
      readonly appUrl: string;
      /** The app's manifest, as JSON. */
      readonly manifest: string;
    }
  | {
      /** The install alone, or what setup removed one for, or why one can't work yet. */
      readonly kind: 'install' | 'all-repositories' | 'several-repositories' | 'has-files' | 'no-repository';
      readonly repository: string;
      readonly repositoryUrl: string;
      readonly installUrl: string;
    }
  | { readonly kind: 'installed' | 'wrong-state' | 'failed' };

const STYLE = `:root { color-scheme: light dark; }
body { max-width: 34rem; margin: 4rem auto; padding: 0 1.5rem; font: 1rem/1.6 system-ui, sans-serif; overflow-wrap: break-word; }
h1 { font-size: 1.5rem; line-height: 1.25; }
ol { padding-left: 1.5rem; }
li { margin: 1.5rem 0; }
p { margin: 0 0 0.75rem; }
button { font: inherit; padding: 0.4rem 0.9rem; }`;

/** A link to GitHub. One that opens a tab leaves the page's other steps in view. */
function link(url: string, label: string, newTab = false): string {
  const target = newTab ? ' target="_blank" rel="noopener"' : '';
  return `<p><a href="${escapeHtml(url)}"${target}>${label}</a></p>`;
}

/** The step that creates the repository, on each page that starts with it. */
function buildRepositoryItem(name: string, url: string): string {
  return `<li><p>Create the repository. Keep the name <strong>${name}</strong> and leave it empty, with no README, license, or .gitignore.</p>
${link(url, 'Create the repository', true)}</li>`;
}

/** The step that installs the app, which has a link only when GitHub isn't about to show the page itself. */
function buildInstallItem(name: string, url?: string): string {
  return `<li><p>Install the app. Choose <strong>Only select repositories</strong>, then select <strong>${name}</strong>.</p>${url === undefined ? '' : `
${link(url, 'Install the app')}`}</li>`;
}

/** What an install that reaches too much gets in reply. */
function buildTooWide(where: string, { repository, installUrl }: { repository: string; installUrl: string }): string {
  return `<p>The app was installed on ${where}. Setup removed that install, because the app should reach one repository. Install it again on <strong>${escapeHtml(repository)}</strong> only.</p>
${link(installUrl, 'Install the app')}`;
}

/** The part of a page below its heading. */
function buildBody(page: LocalPage): string {
  switch (page.kind) {
    case 'start': {
      const slug = escapeHtml(page.slug);
      return `<ol>
${buildRepositoryItem(slug, page.repositoryUrl)}
<li><p>Create the GitHub App. GitHub shows its name and what it can do.</p>
<form action="${escapeHtml(page.appUrl)}" method="post"><input type="hidden" name="manifest" value="${escapeHtml(page.manifest)}"><button>Create the GitHub App</button></form></li>
${buildInstallItem(slug)}
</ol>`;
    }
    case 'install': {
      const name = escapeHtml(page.repository);
      return `<ol>
${buildRepositoryItem(name, page.repositoryUrl)}
${buildInstallItem(name, page.installUrl)}
</ol>`;
    }
    case 'installed':
      return '<p>GitHub is set up. Return to the terminal.</p>';
    case 'all-repositories':
      return buildTooWide('all repositories', page);
    case 'several-repositories':
      return buildTooWide('more than one repository', page);
    case 'has-files':
      return `<p><strong>${escapeHtml(page.repository)}</strong> already has files, and setup needs an empty repository. Setup removed the install. Create an empty repository, then install the app on it.</p>
${link(page.repositoryUrl, 'Create the repository', true)}
${link(page.installUrl, 'Install the app')}`;
    case 'no-repository':
      return `<p>Create the repository first, then install the app on it.</p>
${link(page.repositoryUrl, 'Create the repository', true)}
${link(page.installUrl, 'Install the app')}`;
    case 'wrong-state':
      return "<p>This page didn't come from the setup that's running. Close it and return to the terminal.</p>";
    case 'failed':
      return '<p>Return to the terminal to see what happened.</p>';
  }
}

/**
 * Renders one page as a whole HTML document.
 * @param siteName - the site's name, for the title
 * @param page - the page and what it shows
 */
export function renderLocalPage(siteName: string, page: LocalPage): string {
  const title = `Set up GitHub for ${escapeHtml(siteName)}`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>
${STYLE}
</style>
</head>
<body>
<main>
<h1>${title}</h1>
${buildBody(page)}
</main>
</body>
</html>
`;
}
