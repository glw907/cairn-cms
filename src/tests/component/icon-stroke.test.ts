import { describe, it, expect, afterEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import CheckIcon from '@lucide/svelte/icons/check';
import MarkdownEditor from '../../lib/admin/MarkdownEditor.svelte';
// The compiled sheet: the token and the rules that read it live there, not in the test page.
import compiledAdminCss from '../../../dist/admin/cairn-admin.css?inline';

const FOLD_DOC = ['intro', '::::split', ':::panel', 'inside', ':::', '::::'].join('\n');

let style: HTMLStyleElement | null = null;

afterEach(() => {
  style?.remove();
  style = null;
  document.documentElement.removeAttribute('data-theme');
});

function loadAdminTheme(): void {
  style = document.createElement('style');
  style.textContent = compiledAdminCss;
  document.head.appendChild(style);
  document.documentElement.setAttribute('data-theme', 'cairn-admin');
}

describe('the admin icon stroke', () => {
  it('draws a Lucide icon and the fold chevron at the token stroke', async () => {
    loadAdminTheme();
    const lucide = await render(CheckIcon, { class: 'size-4' });
    const lucideSvg = lucide.container.querySelector('svg')!;
    expect(getComputedStyle(lucideSvg).strokeWidth).toBe('1.75px');
    const editor = await render(MarkdownEditor, { value: FOLD_DOC, name: 'body' });
    await expect.poll(() => editor.container.querySelector('.cm-cairn-fold-btn svg'), { timeout: 20000 }).toBeTruthy();
    const chevron = editor.container.querySelector('.cm-cairn-fold-btn svg')!;
    expect(chevron.hasAttribute('stroke-width')).toBe(false);
    expect(getComputedStyle(chevron).strokeWidth).toBe('1.75px');
  });
});
