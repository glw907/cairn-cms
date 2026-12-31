// cairn-cms: the edit screen's notices, banners, and live-region messages, out of EditPage.svelte.

import { findMediaImagesNeedingAlt, unwrapCairnLink } from './markdown-format.js';
import { createReannounce } from './reannounce.svelte.js';
import { deleteRefusalText } from './refusal.js';
import { FRAGMENTS_CONCEPT_ID } from '../content/concepts.js';
import type { ContentFormFailure, EditData } from '../sveltekit/content-routes.js';

/** One action row in an advisory notice: an `href` row renders a link, an `onAct` row a button. */
type AdvisoryRow = { rowLabel?: string; rowCode?: boolean; label: string; href?: string; onAct?: () => void };
/** A notice ready to render: the server advisory and the client needs-alt notice both map to this. */
export type RenderNotice = { kind: string; message: string; detail?: string; rows: AdvisoryRow[] };

/** The host-supplied reads, writes, and actions `createEditNotices` needs. */
export interface EditNoticesParams {
  /** The edit load's data. */
  getData: () => EditData;
  /** The last content action's failure, or null when none arrived. */
  getForm: () => ContentFormFailure | null | undefined;
  /** Whether a later attempt replaced that failure, so its messages stand down. */
  getFormSuperseded: () => boolean;
  /** The editor's live body. */
  getBody: () => string;
  /** Replace the editor's body, which the bound editor reconciles. */
  setBody: (next: string) => void;
  /** Whether a save or publish failed or stopped without leaving the page, which voids the page-load flash. */
  getFailedInPlace: () => boolean;
  /** The editor's wording for a failure the server did not word, or empty. */
  getFailureNotice: () => string;
  /** The reason a save stopped, when no focus move will read it, or empty. */
  getSpokenReason: () => string;
  /** The needs-alt signal each hero image field reported, keyed by field name. */
  getHeroNeedsAlt: () => Record<string, boolean>;
  /** One post-save redirect flag off the page's search string, or null when absent or unreadable. */
  getRedirectFlag: (key: string) => string | null;
  /** Select a source range in the editor, which lands the author on an image that lacks alt. */
  selectRange: (from: number, to: number) => void;
  /** Open the details panel synchronously, so a field inside it can take focus. */
  revealDetails: () => void;
  /** Focus a hero image field's alt input inside the details panel. */
  focusHeroAlt: (name: string) => void;
}

/**
 * Owns what the edit screen tells the author after a request and while they type: the save
 * guard's broken links, the needs-alt notice, the server advisories, the delete refusal, the
 * failure summary, the post-save flash and its draft and reference warnings, the fragment
 * publish line, and the text of the two live regions. Call the factory during component init,
 * because the assertive region's re-announce counter registers an effect.
 */
export function createEditNotices(params: EditNoticesParams) {
  const form = $derived(params.getFormSuperseded() ? null : params.getForm());
  const data = $derived(params.getData());

  // The publish blast-radius line. Only a fragment carries a count: publishing any other concept
  // never changes another entry's rendered output. The load's inboundLinks already holds a
  // fragment's includers. The line sits muted in the status notice region. It informs the author
  // and asks for no fix.
  const fragmentIncludeCount = $derived(data.conceptId === FRAGMENTS_CONCEPT_ID ? data.inboundLinks.length : 0);
  const fragmentBlastRadiusLine = $derived(
    fragmentIncludeCount > 0
      ? `Publishing updates ${fragmentIncludeCount} ${fragmentIncludeCount === 1 ? 'entry that includes' : 'entries that include'} this fragment.`
      : null,
  );

  // The save guard's broken links, from the blocked action result. The banner reads the immutable
  // action result, so the hrefs the author already fixed are tracked here. Without that, a fixed
  // row would linger and "Remove link" would read as a no-op.
  const brokenLinks = $derived(form?.brokenLinks ?? []);
  let removedLinks = $state<string[]>([]);
  const visibleBrokenLinks = $derived(brokenLinks.filter((h) => !removedLinks.includes(h)));

  // The media images in the live body that carry no alt text, recomputed as the author types. Alt
  // is accessibility debt, never a render or publish failure, so it drives a non-blocking notice.
  const needsAlt = $derived(findMediaImagesNeedingAlt(params.getBody()));
  // The declared top-level image fields label the notice's frontmatter rows. A nested image (a
  // gallery item or an object sub-field) is out of scope for the notice, on purpose.
  const imageFields = $derived(
    data.fields.filter((f) => f.type === 'image').map((f) => ({ name: f.name, label: f.label })),
  );
  // A hero is a frontmatter value with no body offset, so its row focuses the field's alt input
  // instead of selecting a source range. The headline count sums both kinds.
  const heroRows = $derived.by(() => {
    const heroNeedsAlt = params.getHeroNeedsAlt();
    return imageFields.filter((f) => heroNeedsAlt[f.name]);
  });
  const needsAltCount = $derived(needsAlt.length + heroRows.length);

  // The advisory region renders the server's data-only advisories (a row carries an href) and the
  // client needs-alt notice (its rows carry callbacks, which the serializable server shape cannot)
  // through one shape.
  const renderNotices = $derived<RenderNotice[]>([
    ...data.advisories.map((notice) => ({
      kind: notice.kind,
      message: notice.message,
      rows: (notice.actions ?? []).map((action) => ({ label: action.label, href: action.href })),
    })),
    ...(needsAltCount
      ? [
          {
            kind: 'needs-alt',
            message: `${needsAltCount} ${needsAltCount === 1 ? 'image needs' : 'images need'} alt text`,
            detail:
              'Alt text describes an image for readers who cannot see it. Add it now, or save and come back to it.',
            rows: [
              ...needsAlt.map((item) => ({
                rowLabel: item.ref,
                rowCode: true,
                label: 'Add alt text',
                onAct: () => params.selectRange(item.from, item.to),
              })),
              ...heroRows.map((hero) => ({
                rowLabel: hero.label,
                label: 'Add alt text',
                // A hero's alt input lives in the details panel, which starts hidden, and a
                // display:none subtree cannot take focus. The panel opens first.
                onAct: () => {
                  params.revealDetails();
                  params.focusHeroAlt(hero.name);
                },
              })),
            ],
          },
        ]
      : []),
  ]);

  // The delete guard's inbound linkers, from a refused delete. Which gate refused is read straight
  // from the refusal: deriving it from the concept would misreport a fragment the links gate
  // blocked, since that gate runs first and a fragment can itself be a link target.
  const deleteRefusedLinks = $derived(form?.inboundLinks ?? []);
  // The refusal's words, which the banner shows and the assertive region speaks.
  const deleteRefusal = $derived(
    deleteRefusedLinks.length
      ? deleteRefusalText(data.singular, deleteRefusedLinks.length, form?.inboundKind ?? 'link')
      : null,
  );

  // The shared failure summary, shown only when no richer banner claims the failure. The save and
  // delete guards have banners of their own, so this surfaces the rest (a rename refusal, today).
  const formError = $derived(
    form?.error && !form.brokenLinks?.length && !form.inboundLinks?.length ? form.error : '',
  );

  /** Read one post-save redirect flag as a display list. */
  function redirectFlagList(key: string): string {
    const flag = params.getRedirectFlag(key);
    return flag ? flag.split(',').filter(Boolean).join(', ') : '';
  }

  // A save that links to a draft target redirects with ?drafts=<tokens>. A save whose frontmatter
  // references an absent or draft target redirects with ?refs=<concept/id list>. The reference
  // warning never blocks the save: the build's reference check is the integrity authority.
  const draftWarning = $derived(params.getFailedInPlace() ? '' : redirectFlagList('drafts'));
  const referenceWarning = $derived(params.getFailedInPlace() ? '' : redirectFlagList('refs'));

  // The banner and the polite live region read these strings. Removing the reference covers an
  // absent target, which has nothing to publish.
  const referenceBody = $derived.by(() => {
    const many = referenceWarning.includes(',');
    return `Note: this entry references ${many ? 'entries' : 'an entry'} (${referenceWarning}) not yet published. Publish ${many ? 'them' : 'it'} or remove the ${many ? 'references' : 'reference'} before you publish this entry.`;
  });
  const referenceNotice = $derived(`Saved. ${referenceBody}`);
  const draftBody = $derived(
    `Note: this entry links to ${draftWarning.includes(',') ? 'entries' : 'an entry'} that visitors can't reach yet (${draftWarning}).`,
  );

  // The one transient feedback strip under the sticky header. A saved flash with a draft or
  // reference warning yields to the warning alert.
  const flash = $derived.by(() => {
    if (params.getFailedInPlace()) return '';
    if (data.flash === 'saved' && !draftWarning && !referenceWarning)
      return 'Saved. Your site keeps showing the published version until you publish.';
    if (data.flash === 'published') return 'Published. The live site shows this change once the site rebuilds.';
    if (data.flash === 'discarded') return 'Changes discarded.';
    if (data.flash === 'renamed') return `The address is now ${data.slug}.`;
    return '';
  });

  // Two persistent live regions announce the current message, since a role element inserted fresh
  // by an {#if} is announced inconsistently. The polite one carries the success and draft notices,
  // the assertive one the errors. The visible banners keep their styling and drop their roles, so a
  // message is announced once.
  const politeMessage = $derived.by(() => {
    if (draftWarning && referenceWarning) return `Saved. ${draftBody} ${referenceBody}`;
    if (draftWarning) return `Saved. ${draftBody}`;
    if (referenceWarning) return referenceNotice;
    return flash;
  });
  const assertiveMessage = $derived.by(() => {
    const failureNotice = params.getFailureNotice();
    if (failureNotice) return failureNotice;
    const spokenReason = params.getSpokenReason();
    if (spokenReason) return spokenReason;
    if (formError) return formError;
    if (deleteRefusal) return deleteRefusal.announcement;
    if (visibleBrokenLinks.length) {
      const count = visibleBrokenLinks.length;
      return `This entry links to ${count} missing ${count === 1 ? 'entry' : 'entries'}.`;
    }
    return '';
  });
  // Each submit hands a fresh `form` object, so the counter keys the re-announce to the submit
  // rather than to a string change the live region would swallow. A superseded `form` still counts
  // as the source: dropping it is no arrival, and a second bump would cancel `reannounce`.
  const assertive = createReannounce({ getSource: () => params.getForm() ?? data, getMessage: () => assertiveMessage });

  return {
    /** The save guard's broken links the author has not removed yet. */
    get visibleBrokenLinks() {
      return visibleBrokenLinks;
    },
    /** Unwrap a broken link in the body, and hide its row only when the body changed. */
    removeBrokenLink(href: string) {
      const body = params.getBody();
      const next = unwrapCairnLink(body, href);
      if (next !== body) {
        params.setBody(next);
        removedLinks = [...removedLinks, href];
      }
    },
    /** The server advisories and the needs-alt notice, in one render shape. */
    get renderNotices() {
      return renderNotices;
    },
    /** The entries that blocked a refused delete, or empty. */
    get deleteRefusedLinks() {
      return deleteRefusedLinks;
    },
    /** A refused delete's words, or null when no delete was refused. */
    get deleteRefusal() {
      return deleteRefusal;
    },
    /** The failure summary no richer banner claims, or empty. */
    get formError() {
      return formError;
    },
    /** The draft targets a save linked to, as a display list, or empty. */
    get draftWarning() {
      return draftWarning;
    },
    /** The unpublished entries a save referenced, as a display list, or empty. */
    get referenceWarning() {
      return referenceWarning;
    },
    /** The reference warning's sentence. */
    get referenceBody() {
      return referenceBody;
    },
    /** The reference warning's sentence after "Saved." */
    get referenceNotice() {
      return referenceNotice;
    },
    /** The draft warning's sentence. */
    get draftBody() {
      return draftBody;
    },
    /** The transient feedback strip's text, or empty. */
    get flash() {
      return flash;
    },
    /** The polite live region's text. */
    get politeMessage() {
      return politeMessage;
    },
    /** The assertive live region's text, which changes on each fresh submit. */
    get assertiveAnnouncement() {
      return assertive.text;
    },
    /** The fragment publish line, or null off a fragment with no includers. */
    get fragmentBlastRadiusLine() {
      return fragmentBlastRadiusLine;
    },
    /** Re-announce the assertive message for a failure that arrived with no new `form`. */
    reannounce() {
      assertive.bump();
    },
  };
}
