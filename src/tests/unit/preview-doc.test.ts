import { describe, it, expect } from 'vitest';
import { buildPreviewDoc, previewDevices } from '../../lib/admin/preview-doc.js';
import type { PreviewConfig } from '../../lib/content/types.js';

const preview: PreviewConfig = {
  stylesheets: ['/assets/site.css', 'https://cdn.example/theme.css'],
  containerClass: 'prose mx-auto',
};

describe('buildPreviewDoc', () => {
  it('links every stylesheet in the order the adapter names them', () => {
    const doc = buildPreviewDoc('<p>hi</p>', preview);
    const first = doc.indexOf('<link rel="stylesheet" href="/assets/site.css">');
    const second = doc.indexOf('<link rel="stylesheet" href="https://cdn.example/theme.css">');
    expect(first).toBeGreaterThan(-1);
    expect(second).toBeGreaterThan(first);
  });

  it('places the pre-site reset before the stylesheet links so the site CSS wins', () => {
    const doc = buildPreviewDoc('<p>hi</p>', preview);
    const reset = doc.indexOf('<style>body{margin:0;background:var(--color-base-100,#fff)}</style>');
    const link = doc.indexOf('<link rel="stylesheet"');
    expect(reset).toBeGreaterThan(-1);
    expect(link).toBeGreaterThan(reset);
  });

  it('carries the preview-only fragment boundary cue stylesheet before the site links', () => {
    const doc = buildPreviewDoc('<p>hi</p>', preview);
    const boundary = doc.indexOf('.cairn-fragment-boundary{');
    const eyebrow = doc.indexOf('.cairn-fragment-boundary-eyebrow{');
    const link = doc.indexOf('<link rel="stylesheet"');
    expect(boundary).toBeGreaterThan(-1);
    expect(eyebrow).toBeGreaterThan(boundary);
    expect(link).toBeGreaterThan(eyebrow);
  });

  it('pairs the light accent with a prefers-color-scheme: dark override in the admin dark accent, since the preview ground can be dark on a site’s own stylesheet', () => {
    const doc = buildPreviewDoc('<p>hi</p>', preview);
    // The base rule carries cairn-admin.css's light --color-accent (unconditional, the default
    // read on a light or unstyled preview ground).
    expect(doc).toContain('color:oklch(54% 0.16 300)');
    // The dark override lives inside its own prefers-color-scheme block and carries the light
    // theme's dark --color-accent counterpart, never the light value.
    const dark = doc.indexOf('@media (prefers-color-scheme: dark)');
    expect(dark).toBeGreaterThan(-1);
    const afterDark = doc.slice(dark);
    expect(afterDark).toContain('oklch(70% 0.14 300)');
    expect(afterDark).not.toContain('oklch(54% 0.16 300)');
  });

  it('carries the charset and viewport metas under a doctype', () => {
    const doc = buildPreviewDoc('', preview);
    expect(doc.startsWith('<!doctype html>')).toBe(true);
    expect(doc).toContain('<meta charset="utf-8">');
    expect(doc).toContain('<meta name="viewport" content="width=device-width, initial-scale=1">');
  });

  it('retargets every link at a new tab through a head base tag, which the sandbox then blocks', () => {
    // An empty sandbox does NOT make links inert: a sandboxed context may navigate itself, and a
    // srcdoc document resolves relative hrefs against the parent base URL. The base tag turns
    // every link click into a popup the sandbox refuses, which is the promised inertness.
    const doc = buildPreviewDoc('<p>hi</p>', preview);
    const base = doc.indexOf('<base target="_blank">');
    const head = doc.indexOf('</head>');
    expect(base).toBeGreaterThan(-1);
    expect(base).toBeLessThan(head);
    // The styleless document carries it too.
    expect(buildPreviewDoc('<p>hi</p>', null)).toContain('<base target="_blank">');
  });

  it('keeps a plain body and wraps the html in the container class', () => {
    const doc = buildPreviewDoc('<p>hi</p>', preview);
    expect(doc).toContain('<body>');
    expect(doc).toContain('<div class="prose mx-auto"><p>hi</p></div>');
  });

  it('renders the html bare without a containerClass', () => {
    const doc = buildPreviewDoc('<p>hi</p>', { stylesheets: ['/site.css'] });
    expect(doc).toContain('<body>');
    expect(doc).toContain('<p>hi</p>');
    expect(doc).not.toContain('<div class=');
  });

  it('renders a styleless document for a site without the preview knob', () => {
    const doc = buildPreviewDoc('<p>hi</p>', null);
    expect(doc).not.toContain('<link');
    expect(doc).toContain('<body>');
    expect(doc).toContain('<p>hi</p>');
  });

  it('escapes attribute values without touching the already-sanitized html', () => {
    const doc = buildPreviewDoc('<p class="keep">"quotes" stay</p>', {
      stylesheets: ['/a.css?x="y"&z=1'],
      containerClass: 'c<d',
    });
    expect(doc).toContain('href="/a.css?x=&quot;y&quot;&amp;z=1"');
    expect(doc).toContain('class="c&lt;d"');
    // The rendered html comes from the floored pipeline already sanitized; it embeds as-is.
    expect(doc).toContain('<p class="keep">"quotes" stay</p>');
  });
});

describe('buildPreviewDoc language', () => {
  it('declares the language it is given, escaped', () => {
    expect(buildPreviewDoc('<p>hi</p>', preview, 'fr-CA')).toContain('<html data-cairn-preview lang="fr-CA">');
    expect(buildPreviewDoc('<p>hi</p>', null, 'a"><b')).toContain('<html data-cairn-preview lang="a&quot;&gt;&lt;b">');
  });

  it('writes no lang attribute for an empty language', () => {
    expect(buildPreviewDoc('<p>hi</p>', preview, '')).toContain('<html data-cairn-preview>');
    expect(buildPreviewDoc('<p>hi</p>', preview)).toContain('<html data-cairn-preview>');
  });
});

describe('PreviewConfig', () => {
  it('has no bodyClass, top-level or per concept', () => {
    const top: PreviewConfig = {
      stylesheets: [],
      // @ts-expect-error bodyClass is no longer an option
      bodyClass: 'x',
    };
    const perConcept: PreviewConfig = {
      stylesheets: [],
      // @ts-expect-error bodyClass is no longer a per-concept option
      byConcept: { posts: { bodyClass: 'x' } },
    };
    expect([top, perConcept]).toHaveLength(2);
  });
});

describe('previewDevices', () => {
  it('offers the four locked widths in menu order', () => {
    expect(previewDevices.map((d) => [d.id, d.label, d.width])).toEqual([
      ['desktop', 'Desktop', null],
      ['tablet', 'Tablet', 768],
      ['phone', 'Phone', 390],
      ['small', 'Small phone', 320],
    ]);
  });
});
