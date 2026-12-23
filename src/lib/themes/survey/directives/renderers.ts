// This theme's directive renderers: a partial map from directive name to a `build` function that
// replaces the stock default. Each one calls the stock build and rearranges what it returns, so the
// class names, the accessible name, and the video's check on its address stay the engine's. Every
// other directive reaches its look through theme.css alone.
import type { Element } from 'hast';
import { h } from 'hastscript';
import type { DirectiveRenderer, DirectiveRenderers } from '../../../stock/directives/compose.js';
import { vocabulary, type DirectiveKit } from '../../../stock/directives/vocabulary.js';
import { makeIconRenderer } from '../../../stock/render.js';
import { icons } from '../icons.js';

const kit: DirectiveKit = { icons, makeIcon: makeIconRenderer(icons) };
const stockCallout = vocabulary.callout();
const stockVideo = vocabulary.video(kit);

/**
 * What a callout's tone puts before its title: the glyph, unless the author names one, and the word a
 * reader hears who can't see the glyph or its color. A note, the stock default tone, says nothing.
 */
const TONES = new Map([
  ['tip', { glyph: 'lightbulb', spoken: 'Tip: ' }],
  ['warning', { glyph: 'alert', spoken: 'Warning: ' }],
]);
const NOTE = { glyph: 'info', spoken: '' };

/**
 * The stock callout, its title opening on a glyph and on its tone's name, which is read and never
 * shown. An icon name outside Survey's set takes the tone's glyph.
 */
const callout: DirectiveRenderer = (ctx) => {
  const aside = stockCallout.build(ctx);
  const [title, , points] = aside.children as Element[];
  const authored = ctx.attr('icon');
  const tone = TONES.get(ctx.attr('tone') ?? '') ?? NOTE;
  const glyph = authored && Object.hasOwn(icons, authored) ? authored : tone.glyph;
  title.children = [
    kit.makeIcon(glyph),
    ...(tone.spoken ? [h('span', { className: ['sr-only'] }, tone.spoken)] : []),
    h('span', title.children),
  ];
  // Safari drops the list role from a list with no markers.
  if (points.children.length > 0) points.properties.role = 'list';
  return aside;
};

/** The stock video link, its platform moved out of the panel and into the caption row. */
const video: DirectiveRenderer = (ctx) => {
  const figure = stockVideo.build(ctx);
  const [link, caption] = figure.children as Element[];
  const [panel, platform] = link.children as Element[];
  link.children = [panel];
  caption.children = [
    h('span', { className: ['video-facade-title'] }, caption.children),
    h('span', platform.properties, ['Plays from ', ...platform.children]),
  ];
  return figure;
};

/**
 * Survey's directive renderers: a callout that opens on a glyph, and a video that names its platform
 * under the panel.
 * @beta
 */
export const renderers: DirectiveRenderers = { callout, video };
