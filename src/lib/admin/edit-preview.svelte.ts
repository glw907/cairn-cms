// cairn-cms: the edit screen's Write/Preview mode and its rendered preview, out of EditPage.svelte.

import { buildPreviewDoc, previewDevice, previewDevices, type PreviewDeviceId } from './preview-doc.js';
import { arbitrateChecked } from './spellcheck.js';
import { manifestLinkResolver } from '../content/manifest.js';
import { manifestFragmentResolver } from '../render/resolve-include.js';
import { manifestMediaResolver } from '../media/resolver.js';
import type { MediaEntry } from '../media/manifest.js';
import type { SiteRender } from '../site/types.js';
import type { EditData } from '../sveltekit/content-routes.js';

/** The preview frame's device width, a per-browser preference under this key. */
const DEVICE_STORAGE_KEY = 'cairn-editor-preview-device';

/** How long the preview waits after the last keystroke before it renders. */
const RENDER_DEBOUNCE_MS = 150;

/**
 * The host-supplied reads `createEditPreview` needs. Every value is a getter, because `data` is
 * replaced when the page reloads and the body changes with every keystroke.
 */
export interface EditPreviewParams {
  /** The edit load's data: the entry's concept and frontmatter, its targets, and the preview knob. */
  getData: () => EditData;
  /** The live editor body the preview renders. */
  getBody: () => string;
  /** The site's render pipeline, or undefined when the site renders no preview. */
  getRender: () => SiteRender | undefined;
  /** The records uploaded this session, which resolve before the next save commits them. */
  getUploadedRecords: () => MediaEntry[];
  /** The media delivery base the picker uses. */
  getMediaBase: () => string;
  /** The entry this screen edits, as `concept/id`, which an include notice names. */
  getEntryKey: () => string;
}

/**
 * Owns which pane the editor card shows, the preview frame's device width, and the debounced
 * render of the live body. Write is always the landing pane. An effect reads the stored device
 * width, which keeps the read out of SSR. A render that throws sets `previewFailed`, and the pane
 * then says so instead of going blank. The factory registers effects, so call it during component
 * init.
 */
export function createEditPreview(params: EditPreviewParams) {
  let mode = $state<'write' | 'preview'>('write');
  let previewHtml = $state('');
  let previewFailed = $state(false);
  let device = $state<PreviewDeviceId>('desktop');

  // The storage read tracks nothing reactive, so it runs once.
  $effect(() => {
    const stored = localStorage.getItem(DEVICE_STORAGE_KEY);
    if (previewDevices.some((d) => d.id === stored)) device = stored as PreviewDeviceId;
  });

  const activeDevice = $derived(previewDevice(device));
  // The iframe document around the rendered html: the site's stylesheets from the adapter's
  // preview knob, or a styleless document when the site sets none.
  const previewDoc = $derived(
    buildPreviewDoc(previewHtml, params.getData().preview, document.documentElement.lang),
  );

  // A cairn: link resolves to its live permalink, and a missing target to undefined, which the
  // render step marks as a broken link.
  const resolveLink = $derived(manifestLinkResolver(params.getData().linkTargets));
  // The committed media targets merged with this session's uploads, so a just-uploaded image
  // renders before the next save commits it rather than reading as a broken reference.
  const resolveMedia = $derived(
    manifestMediaResolver(
      {
        ...params.getData().mediaTargets,
        ...Object.fromEntries(
          params.getUploadedRecords().map((r) => [r.hash, { slug: r.slug, ext: r.ext, contentType: r.contentType }]),
        ),
      },
      params.getMediaBase(),
    ),
  );
  // An include resolves to the fragment's raw body, so it renders in place. With no fragments
  // concept, or on a fragment itself, every include stays unresolved, which is what the build
  // ships. The resolver marks the spliced blocks with the preview-only boundary cue, and the
  // entry key names this entry in an include notice.
  const resolveFragment = $derived(manifestFragmentResolver(params.getData().fragmentTargets, params.getEntryKey()));

  // Render as the body changes, debounced. The site's render is the floored pipeline, and its
  // output is already sanitized. The call threads the entry context the public route passes
  // (concept and frontmatter): an entry-aware renderer's preview then matches its page. The
  // frontmatter is the loaded snapshot. The arbiter discards a slow render that resolves after a
  // newer one started.
  const previewArbiter = arbitrateChecked();
  $effect(() => {
    if (mode !== 'preview') return;
    const render = params.getRender();
    if (!render) return;
    // The tracked reads: the body and the three resolvers.
    const body = params.getBody();
    const links = resolveLink;
    const media = resolveMedia;
    const fragments = resolveFragment;
    const run = previewArbiter.next();
    const handle = setTimeout(async () => {
      try {
        const data = params.getData();
        const html = await render({
          body,
          concept: data.conceptId,
          frontmatter: data.frontmatter,
          resolveLink: links,
          resolveMedia: media,
          resolveFragment: fragments,
        });
        if (previewArbiter.accept(run)) {
          previewHtml = html;
          previewFailed = false;
        }
      } catch {
        if (previewArbiter.accept(run)) {
          previewHtml = '';
          previewFailed = true;
        }
      }
    }, RENDER_DEBOUNCE_MS);
    return () => {
      clearTimeout(handle);
      // Every rerun and the final teardown invalidate the render in flight, so a slow render never
      // writes into the pane after the screen is gone.
      previewArbiter.next();
    };
  });

  return {
    /** The pane the editor card shows. */
    get mode() {
      return mode;
    },
    /** The last rendered body html, empty before the first render and after a failure. */
    get previewHtml() {
      return previewHtml;
    },
    /** True after a render threw. */
    get previewFailed() {
      return previewFailed;
    },
    /** The picked device width's id. */
    get device() {
      return device;
    },
    /** The picked device, with its width and label. */
    get activeDevice() {
      return activeDevice;
    },
    /** The sandboxed frame's whole document. */
    get previewDoc() {
      return previewDoc;
    },
    /** Show the Write or the Preview pane. */
    setMode(m: 'write' | 'preview') {
      mode = m;
    },
    /** Pick a device width and keep it for this browser. */
    setDevice(id: PreviewDeviceId) {
      device = id;
      localStorage.setItem(DEVICE_STORAGE_KEY, id);
    },
  };
}
