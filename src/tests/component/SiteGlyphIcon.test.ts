import { describe, it, expect } from 'vitest';
import { render } from 'vitest-browser-svelte';
import SiteGlyphIcon from '../../lib/admin/SiteGlyphIcon.svelte';

describe('SiteGlyphIcon', () => {
  it('draws the glyph path in a 256-unit viewBox, hidden from assistive tech', async () => {
    const screen = await render(SiteGlyphIcon, { path: 'M10 10h20', class: 'size-4' });
    const svg = screen.container.querySelector('svg')!;
    expect(svg.getAttribute('viewBox')).toBe('0 0 256 256');
    expect(svg.getAttribute('fill')).toBe('currentColor');
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.querySelector('path')?.getAttribute('d')).toBe('M10 10h20');
  });

  it('keeps the cairn-glyph class and adds the caller classes', async () => {
    const screen = await render(SiteGlyphIcon, { path: 'M5 5h30', class: 'size-5 text-muted' });
    const svg = screen.container.querySelector('svg')!;
    expect(svg.classList.contains('cairn-glyph')).toBe(true);
    expect(svg.classList.contains('size-5')).toBe(true);
    expect(svg.classList.contains('text-muted')).toBe(true);
  });
});
