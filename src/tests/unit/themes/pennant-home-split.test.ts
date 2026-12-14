import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { splitHomeBanner } from '../../../lib/themes/pennant/home-split.js';

const ROOT = process.cwd();

const BANNER = '<div class="x" data-cairn-island="banner" data-cairn-props="{&#x22;message&#x22;:&#x22;Hi&#x22;}"><div class="banner">Hi</div></div>';

describe('splitHomeBanner', () => {
  it('lifts a leading banner and returns the rest', () => {
    const split = splitHomeBanner(`${BANNER}\n<p>Body</p>`);
    expect(split.banner).toBe(BANNER);
    expect(split.rest).toBe('<p>Body</p>');
  });

  it('returns a body with no leading banner whole', () => {
    const body = `<p>Body</p>${BANNER}`;
    expect(splitHomeBanner(body)).toEqual({ banner: '', rest: body });
  });

  it('returns a banner that never closes whole', () => {
    const body = '<div data-cairn-island="banner"><div>';
    expect(splitHomeBanner(body)).toEqual({ banner: '', rest: body });
  });

  it('does not end the banner at a </div> typed inside a quoted attribute value', () => {
    const attack = '<div data-cairn-island="banner" data-cairn-props="{&#x22;message&#x22;:&#x22;Sale > </div><img src=x onerror=alert(1)>&#x22;}"><div class="banner">Sale</div></div>';
    const split = splitHomeBanner(`${attack}<p>Body</p>`);
    expect(split.banner).toBe(attack);
    expect(split.rest).toBe('<p>Body</p>');
  });

  it('steps over a </div> in another tag attribute', () => {
    const banner = '<div data-cairn-island="banner"><p title="a > </div>">x</p></div>';
    expect(splitHomeBanner(`${banner}<p>Body</p>`).banner).toBe(banner);
  });
});

/** The organization home body ahead of its last rule, as the viewer build renders it. */
const HOME_BEFORE = JSON.parse(readFileSync(resolve(ROOT, 'scripts/theme/fixtures/pennant-home-before.json'), 'utf8'));
const BANNER_WRAPPER = /^<div data-cairn-island="banner"[^>]*>[\s\S]*<\/div><\/div>$/;

describe('the home split over rendered bodies', () => {
  it('lifts a live banner off the start of the body', () => {
    const html = `\n  <div data-cairn-island="banner" data-cairn-props="{}"><div class="banner" role="status"><p class="banner-message">Open</p></div></div>\n<h2>Next</h2>`;
    expect(splitHomeBanner(html)).toEqual({
      banner: '<div data-cairn-island="banner" data-cairn-props="{}"><div class="banner" role="status"><p class="banner-message">Open</p></div></div>',
      rest: '<h2>Next</h2>',
    });
  });

  it('lifts an expired banner, which renders its hidden fallback', () => {
    const banner = '<div data-cairn-island="banner" data-cairn-props="{}"><div hidden class="banner-expired"></div></div>';
    expect(splitHomeBanner(`${banner}<p>Body</p>`)).toEqual({ banner, rest: '<p>Body</p>' });
  });

  it('leaves a body that opens with no banner whole', () => {
    const html = '<h2>What we do</h2><div data-cairn-island="banner" data-cairn-props="{}"><div class="banner"></div></div>';
    expect(splitHomeBanner(html)).toEqual({ banner: '', rest: html });
  });

  it("lifts the organization set's rendered banner, live and expired", () => {
    const home = readFileSync(resolve(ROOT, 'sets/organization/src/content/pages/home.md'), 'utf8');
    const message = /:::banner\{message="([^"]+)"/.exec(home)?.[1];
    expect(message).toBeDefined();
    const live = splitHomeBanner(HOME_BEFORE.live);
    expect(live.banner).toMatch(BANNER_WRAPPER);
    expect(live.banner, 'the fixture carries the set home page banner').toContain(`<p class="banner-message">${message}</p>`);
    expect(live.rest.startsWith('<h2 id="what-we-do">')).toBe(true);
    const expired = splitHomeBanner(HOME_BEFORE.expired);
    expect(expired.banner).toMatch(BANNER_WRAPPER);
    expect(expired.banner).toContain('class="banner-expired"');
    expect(expired.rest).toBe(live.rest);
  });
});
