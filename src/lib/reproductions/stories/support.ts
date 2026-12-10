// cairn-cms: the pieces shared by every reproduction story that mounts `EditPage`, extracted out
// of ./editor.ts once ./publish.ts needed the same prop bag and the same
// hydration wait for a second story. Each story module still builds its props object beyond
// what `editPageProps()` returns, and a fixture stays in its story module until a second
// module needs that same one.
import type { NamedField } from '../../content/types.js';
import { resolvePermalink } from '../../content/url-policy.js';
import { slugFromId } from '../../content/ids.js';
import type { SiteRender } from '../../site/types.js';
import { defineRegistry, type BlockRegistry } from '../../render/registry.js';
import type { EditData } from '../../sveltekit/content-routes-entry-read.js';
import type { EntrySummary, ListData } from '../../sveltekit/content-routes-list.js';
import { fixtureConcept, fixtureEntries, fixtureRouting, fixtureSiteName, fixtureTidyReview } from '../fixtures.js';

/** The entry every `EditPage` story opens: the first fixture post, the one `fixtureDeskPathname` names. */
export const ENTRY: EntrySummary = fixtureEntries[0]!;

/**
 * How long a settle waits for a surface CodeMirror builds. The editor arrives through dynamic
 * imports in `onMount`, and the first one on a page pays the cold start, so this is sized like the
 * engine's editor component tests rather than like a render tick.
 */
const SETTLE_TIMEOUT_MS = 20_000;

/**
 * Wait for a selector to appear under the mounted root, the observable condition a settle or a pose
 * waits on rather than a fixed delay.
 * @param root - the mounted story's container
 * @param selector - what the contracted surface renders as once it exists
 * @param what - the surface's name, for the failure message a capture would otherwise report as a
 * blank frame
 * @returns the matched element
 * @throws when the surface never appears
 */
export async function waitFor(root: HTMLElement, selector: string, what: string): Promise<HTMLElement> {
  const deadline = Date.now() + SETTLE_TIMEOUT_MS;
  for (;;) {
    const found = root.querySelector<HTMLElement>(selector);
    if (found) return found;
    // An unmount mid-settle (a teardown between story mounts, an aborted capture, a docs page
    // navigating away) removes the root from the document while this loop is still running. Left
    // unchecked, the loop polls a detached subtree for the full deadline and then rejects with a
    // message that blames the story for what was actually an unmount; throw as soon as it happens
    // instead.
    if (!root.isConnected) {
      throw new Error(
        `cairn: reproductions: ${what} ("${selector}") never appeared, and the mounted root was ` +
          'removed from the document while waiting (the root disconnected, not a slow story)',
      );
    }
    if (Date.now() > deadline) {
      throw new Error(`cairn: reproductions: ${what} ("${selector}") never appeared under the mounted story`);
    }
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
}

/**
 * Wait for a control to appear, then click it, the two halves every pose runs to reach a state
 * that lives in internal component state rather than a prop.
 * @param root - the mounted story's container
 * @param selector - what the control renders as
 * @param what - the control's name, for the failure message a capture would otherwise report as a
 * blank frame
 * @throws when the control never appears
 */
export async function clickWhenPresent(root: HTMLElement, selector: string, what: string): Promise<void> {
  (await waitFor(root, selector, what)).click();
}

/**
 * The editing surface CodeMirror replaces the server render with. Until it lands, `MarkdownEditor`
 * is a hidden input, an empty div, and a fallback textarea, so every `EditPage` story waits here
 * before a capture reads the frame.
 * @param root - the mounted story's container
 */
export async function settleEditingSurface(root: HTMLElement): Promise<void> {
  await waitFor(root, '#cairn-pane-write .cm-content', 'the editing surface');
}

/** The one sample block the fold pill and the insert palette resolve their labels through. */
export const fixtureRegistry: BlockRegistry = defineRegistry({
  blocks: [
    {
      name: 'two-up',
      label: 'Two-up layout',
      description: 'Two short passages side by side.',
      use: 'Use to set two short passages beside each other.',
      build: () => ({ type: 'element', tagName: 'div', properties: {}, children: [] }),
    },
  ],
});

/** The concept's frontmatter form: the title, the Hidden toggle, and the three Details fields. */
const fixtureFields: NamedField[] = [
  { name: 'title', label: 'Title', type: 'text', required: true },
  { name: 'draft', label: 'Hidden', type: 'boolean' },
  { name: 'date', label: 'Date', type: 'date', required: true },
  { name: 'tags', label: 'Tags', type: 'multiselect', taxonomy: true, options: ['how-to', 'gear', 'community-news'] },
  { name: 'lead', label: 'Lead picture', type: 'image', seo: true },
];

/**
 * The entry body every `EditPage` story edits.
 *
 * It carries NO media image on purpose. The preview pane resolves a reference under the media base
 * `ReproContext` provides, and this fixture ships no asset behind it. The page contract for these
 * rows is the screen and its tabs, never an illustrated preview, so the omission costs the stories
 * nothing.
 */
const FIXTURE_BODY = [
  'The east entrance is twenty minutes off the highway, and the last mile of it is gravel.',
  '',
  '## Before you go',
  '',
  'Park in the upper lot. The lower one floods through early June and the tow notices are real.',
  '',
  '- Two litres of water each, more on a warm day',
  '- A layer for the ridge, which stays windy until midsummer',
  '- Boots you have already broken in',
  '',
  'The first mile climbs steadily through spruce before the trail opens onto the bench.',
].join('\n');

/**
 * The design-accurate preview the Preview tab renders, the one thing a site brings rather than the
 * engine. This is a story fixture, not a markdown pipeline: it turns the fixture body's blocks into
 * a small styled document, so the pane shows a page rather than unstyled markup. The style rides in
 * the returned html, which the preview frame's srcdoc carries, so the frame fetches nothing.
 * A real adapter's render is the floored engine pipeline, which sanitizes; this one escapes its
 * input instead, since the pane renders whatever the mounted editor holds and that is a live
 * surface, not only the fixture body.
 * @param input - the preview call's body and entry context; only the body is read here
 * @returns the html the preview frame renders
 */
const fixtureRender: SiteRender = async (input) => {
  const text = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const blocks = input.body
    .split('\n\n')
    .map((block) => {
      if (block.startsWith('## ')) return `<h2>${text(block.slice(3))}</h2>`;
      if (block.startsWith('- ')) {
        const items = block
          .split('\n')
          .map((line) => `<li>${text(line.replace(/^- /, ''))}</li>`)
          .join('');
        return `<ul>${items}</ul>`;
      }
      return `<p>${text(block)}</p>`;
    })
    .join('');
  const style = [
    'body{font-family:Georgia,serif;line-height:1.6;padding:2rem 1.5rem}',
    'article{max-width:34rem;margin:0 auto}',
    'h2{font-size:1.4rem;line-height:1.3;margin:2rem 0 .5rem}',
    'p,ul{margin:0 0 1rem}',
  ].join('');
  return `<style>${style}</style><article>${blocks}</article>`;
};

/**
 * One `EditPage` prop bag, fresh per story so several mounted editors never share a frontmatter
 * object. The shape is a real edit load's, so the component sees exactly what an admin route hands
 * it.
 * @returns the full prop bag `EditPage` takes
 */
export function editPageProps(): Record<string, unknown> {
  const slug = slugFromId(ENTRY.id, fixtureConcept.datePrefix);
  const data: EditData & { siteName: string } = {
    conceptId: fixtureConcept.id,
    id: ENTRY.id,
    label: fixtureConcept.label,
    singular: fixtureConcept.singular,
    fields: fixtureFields,
    frontmatter: {
      title: ENTRY.title,
      date: ENTRY.date,
      draft: false,
      tags: ['how-to'],
    },
    body: FIXTURE_BODY,
    title: ENTRY.title,
    isNew: false,
    flash: null,
    // The date-stripped id, the way a dated concept's edit load composes it, and the address the
    // concept's pattern resolves from it, so the pictured URL cannot drift from the entry the story
    // opens.
    slug,
    address: resolvePermalink(fixtureConcept, { id: ENTRY.id, slug, date: ENTRY.date ?? undefined }),
    linkTargets: [],
    fragmentTargets: null,
    routable: true,
    mediaTargets: {},
    mediaLibrary: {},
    inboundLinks: [],
    pending: false,
    published: true,
    publishActions: [],
    // Non-null with no stylesheets: the frame links nothing (a docs page fetches no site CSS), and
    // the "preview shows unstyled markup" hint an unset knob renders stays off a reader's screen.
    preview: { stylesheets: [] },
    siteDictionary: [],
    tidy: { enabled: true, model: 'claude-sonnet-5-5', conventions: fixtureTidyReview.conventions },
    advisories: [],
    orphanTags: [],
    siteName: fixtureSiteName,
  };
  return {
    data,
    registry: fixtureRegistry,
    render: fixtureRender,
    form: null,
    // Fix 3: no mounted editing surface starts a spellcheck Worker or fetches its wasm and
    // dictionary, whatever the reader's stored preference says.
    spellcheckOverride: false,
  };
}

/**
 * A fresh `ConceptList` load over the fixture concept, one call per story, the way
 * {@link editPageProps} gives each `EditPage` story its bag: `editor/sidebar-list` and
 * `publish/refusal-banner` both mount `ConceptList` against this same load, and two mounted lists
 * sharing one object would alias each other's state. `entries` stays the shared read-only fixture
 * array, which no mounted list writes to.
 * @returns the list load both `ConceptList` stories take
 */
export function conceptListData(): ListData {
  return {
    conceptId: fixtureConcept.id,
    label: fixtureConcept.label,
    singular: fixtureConcept.singular,
    ...fixtureRouting(),
    entries: fixtureEntries,
    error: null,
    formError: null,
    publishedAll: null,
  };
}
