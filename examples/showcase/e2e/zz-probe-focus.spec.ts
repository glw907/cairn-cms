import { appendFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';

// Uncommitted focus-ring probe: the desktop crumb test, instrumented to record node identity.
const OUT = process.env.PROBE_OUT;
test.use({ trace: 'retain-on-failure' });

for (let copy = 0; copy < 30; copy += 1)
test(`probe ${copy}: first breadcrumb crumb keeps room for its focus ring`, async ({ page }, info) => {
  const consoleLines: string[] = [];
  const t0 = Date.now();
  page.on('console', (m) => consoleLines.push(`${Date.now() - t0}ms ${m.type()}: ${m.text()}`));
  page.on('pageerror', (e) => consoleLines.push(`${Date.now() - t0}ms pageerror: ${e.message}`));
  await page.addInitScript(() => {
    const w = window as unknown as { __probe: unknown[] };
    w.__probe = [];
    const t = performance.now();
    document.addEventListener(
      'focusout',
      (e) => {
        const el = e.target as HTMLElement;
        w.__probe.push({
          at: Math.round(performance.now() - t),
          ev: 'focusout',
          tag: el.tagName,
          marked: !!(el as unknown as { __mark?: boolean }).__mark,
          connected: el.isConnected,
          to: (e as FocusEvent).relatedTarget ? (e as FocusEvent).relatedTarget!.constructor.name + ':' + ((e as FocusEvent).relatedTarget as HTMLElement).outerHTML.slice(0, 120) : null,
          stack: new Error().stack?.split('\n').slice(1, 12).join(' | '),
        });
      },
      true,
    );
    const obs = new MutationObserver((muts) => {
      for (const m of muts) {
        for (const n of Array.from(m.removedNodes)) {
          if (n instanceof HTMLElement && (n.querySelector?.('nav[aria-label="Breadcrumb"]') || n.matches?.('nav[aria-label="Breadcrumb"], nav[aria-label="Breadcrumb"] *'))) {
            w.__probe.push({ at: Math.round(performance.now() - t), ev: 'removed', tag: n.tagName, cls: n.className, parent: (m.target as HTMLElement).tagName + '.' + (m.target as HTMLElement).className });
          }
        }
      }
    });
    document.addEventListener('DOMContentLoaded', () => obs.observe(document.documentElement, { childList: true, subtree: true }));
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/admin/posts/2026-06-hello');
  await expect(page.getByRole('tab', { name: 'Write' })).toBeVisible();

  const nav = page.locator('nav[aria-label="Breadcrumb"]');
  const firstCrumb = nav.locator('a').first();
  await firstCrumb.focus();
  await firstCrumb.evaluate((n) => {
    (n as unknown as { __mark: boolean }).__mark = true;
    (window as unknown as { __marked: Element }).__marked = n;
  });
  const record = async (where: string, err?: unknown) => {
    const state = await page.evaluate(() => {
      const w = window as unknown as { __probe: unknown[]; __marked?: Element };
      const now = document.querySelector('nav[aria-label="Breadcrumb"] a') as HTMLElement | null;
      const ae = document.activeElement as HTMLElement | null;
      return {
        nowCarriesMark: !!(now as unknown as { __mark?: boolean } | null)?.__mark,
        markedConnected: w.__marked?.isConnected ?? null,
        markedIsActive: w.__marked === ae,
        active: ae ? { tag: ae.tagName, text: (ae.textContent ?? '').slice(0, 60), cls: ae.className?.toString().slice(0, 80), admin: ae.closest('[data-cairn-admin]')?.tagName ?? null } : null,
        hasFocus: document.hasFocus(),
        events: w.__probe,
      };
    });
    const line = JSON.stringify({ where, repeat: info.repeatEachIndex, retry: info.retry, err: err ? String(err).slice(0, 400) : null, state, console: consoleLines });
    if (OUT) appendFileSync(OUT, line + '\n');
    if (where !== 'pass') console.log('PROBE-RECORD ' + line);
    await info.attach(`probe-${where}`, { body: line, contentType: 'application/json' });
  };
  try {
    await expect(firstCrumb).toBeFocused();
  } catch (e) {
    await record('toBeFocused', e);
    throw e;
  }

  const ring = await firstCrumb.evaluate((node) => {
    const style = getComputedStyle(node);
    return { width: parseFloat(style.outlineWidth), offset: parseFloat(style.outlineOffset), connected: node.isConnected };
  });
  const ringReach = ring.width + ring.offset;
  if (Number.isNaN(ringReach)) await record('ring-NaN', JSON.stringify(ring));

  const navBox = (await nav.boundingBox())!;
  const crumbBox = (await firstCrumb.boundingBox())!;
  await record('pass');
  expect(crumbBox.x - navBox.x).toBeGreaterThanOrEqual(ringReach);
});
