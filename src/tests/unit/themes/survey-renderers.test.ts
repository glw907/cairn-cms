import { describe, expect, it } from 'vitest';
import { createRenderer } from '../../../lib/index.js';
import { composeBlocks } from '../../../lib/stock/directives/compose.js';
import { icons } from '../../../lib/themes/survey/icons.js';
import { renderers } from '../../../lib/themes/survey/directives/renderers.js';
import { icons as waymarkIcons } from '../../../lib/themes/waymark/icons.js';

const renderer = createRenderer({ blocks: composeBlocks(icons, renderers) });

/** A callout's title row, from the glyph's path to the end of the title. */
async function calloutTitle(
  attrs: string,
): Promise<{ path?: string; spoken?: string; text?: string }> {
  const html = await renderer.render({
    body: `:::callout[Read *this* first]{${attrs}}\nBody.\n:::`,
  });
  const title = html.match(/<p class="callout-title">(.*?)<\/p>/s)?.[1] ?? '';
  return {
    path: title.match(/^<span class="cairn-icon"><svg [^>]*><path d="([^"]+)">/)?.[1],
    spoken: title.match(/<\/svg><\/span><span class="sr-only">([^<]*)<\/span><span>/)?.[1],
    text: title.match(/<\/span><span>(.*)<\/span>$/)?.[1],
  };
}

describe("survey's callout", () => {
  it("opens a callout on its tone's glyph, or on the icon its author named", async () => {
    const text = 'Read <em>this</em> first';
    expect(await calloutTitle('tone="note"')).toEqual({
      path: icons.info,
      text,
    });
    expect(await calloutTitle('tone="tip"')).toEqual({
      path: icons.lightbulb,
      spoken: 'Tip: ',
      text,
    });
    expect(await calloutTitle('tone="warning"')).toEqual({
      path: icons.alert,
      spoken: 'Warning: ',
      text,
    });
    expect(await calloutTitle('tone="warning" icon="leaf"')).toEqual({
      path: icons.leaf,
      spoken: 'Warning: ',
      text,
    });
  });

  it('gives a callout its points as a list, and no list role without them', async () => {
    const render = (points: string) =>
      renderer.render({ body: `::::callout[Read this]{tone="note"}\nBody.\n${points}\n::::` });
    expect(await render('\n:::points\n- One\n:::')).toContain(
      '<ul class="callout-points" role="list">',
    );
    expect(await render('')).not.toContain('role="list"');
  });

  it("takes the tone's glyph for an icon the theme has no drawing of", async () => {
    expect((await calloutTitle('tone="tip" icon="no-such-icon"')).path).toBe(icons.lightbulb);
  });
});

describe("survey's video", () => {
  const video = (url: string) =>
    renderer.render({
      body: `:::video{url="${url}" title="Splitting a round"}\n:::`,
    });

  it('names the platform in the caption row of a video', async () => {
    const html = await video('https://vimeo.com/76979871');
    expect(html).toContain(
      '<figcaption class="video-facade-caption"><span class="video-facade-title">Splitting a round</span>' +
        '<span class="video-facade-platform">Plays from Vimeo</span></figcaption>',
    );
    // The panel holds the play glyph alone, and the link still says where it goes.
    const link = html.match(/<a class="video-facade-link".*?<\/a>/s)?.[0];
    expect(link).toContain(
      'aria-label="Watch &#x22;Splitting a round&#x22; on Vimeo (opens in a new tab)"',
    );
    expect(link).toContain(icons.play);
    expect(link).not.toContain('video-facade-platform');
  });

  it('still refuses a video from another host', async () => {
    await expect(video('https://video.example.com/1')).rejects.toThrow(
      /not a supported YouTube or Vimeo link/,
    );
  });
});

describe("survey's icons", () => {
  it("survey's icons keep every name Waymark's have", () => {
    expect(Object.keys(icons)).toEqual(expect.arrayContaining(Object.keys(waymarkIcons)));
    // The engine fills a glyph and never strokes it, so every shape in one has to close.
    for (const [name, path] of Object.entries(icons)) {
      const count = (command: string) => path.split(command).length - 1;
      expect(count('Z'), name).toBe(count('M'));
    }
  });
});
