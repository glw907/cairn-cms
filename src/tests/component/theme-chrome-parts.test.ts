// A theme's chrome views draw the site header and footer the theme ships, unless the site names its
// own in the `parts` prop. Each theme's layout and error view is checked both ways.
import type { Component } from 'svelte';
import { createRawSnippet } from 'svelte';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import WaymarkLayout from '../../lib/themes/waymark/Layout.svelte';
import WaymarkError from '../../lib/themes/waymark/Error.svelte';
import PennantLayout from '../../lib/themes/pennant/Layout.svelte';
import PennantError from '../../lib/themes/pennant/Error.svelte';
import SuppliedHeader from './_SuppliedHeader.svelte';
import SuppliedFooter from './_SuppliedFooter.svelte';

const page = createRawSnippet(() => ({ render: () => '<p>the page</p>' }));

/** Each theme's chrome views, by a label the failure names. */
const VIEWS: Array<[string, Component<any>]> = [
  ['waymark layout', WaymarkLayout],
  ['waymark error', WaymarkError],
  ['pennant layout', PennantLayout],
  ['pennant error', PennantError],
];

describe('the chrome views', () => {
  it('renders a site header the parts prop supplies in place of the theme header', async () => {
    for (const [label, View] of VIEWS) {
      const screen = await render(View, { sheets: [], parts: { SiteHeader: SuppliedHeader }, children: page });
      await expect.element(screen.getByTestId('supplied-header'), { message: label }).toBeInTheDocument();
      expect(screen.container.querySelector('.site-header'), label).toBeNull();
      expect(screen.container.querySelector('footer'), label).not.toBeNull();
      screen.unmount();
    }
  });

  it('renders a site footer the parts prop supplies in place of the theme footer', async () => {
    for (const [label, View] of VIEWS) {
      const screen = await render(View, { sheets: [], parts: { SiteFooter: SuppliedFooter }, children: page });
      await expect.element(screen.getByTestId('supplied-footer'), { message: label }).toBeInTheDocument();
      expect(screen.container.querySelectorAll('footer'), label).toHaveLength(1);
      expect(screen.container.querySelector('.site-header'), label).not.toBeNull();
      screen.unmount();
    }
  });

  it("draws the theme's own header and footer when the parts prop names none", async () => {
    for (const [label, View] of VIEWS) {
      const screen = await render(View, { sheets: [], children: page });
      expect(screen.container.querySelector('.site-header'), label).not.toBeNull();
      expect(screen.container.querySelector('footer'), label).not.toBeNull();
      screen.unmount();
    }
  });
});
