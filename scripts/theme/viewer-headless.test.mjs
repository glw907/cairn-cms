// The viewer's headless mode on Pennant: one conformance page, two widths, both color modes, and two
// of its color pairs give eight PNGs, the pair changes the pixels, and a dark build's options sheet
// ends with the dark mode sheet.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import path from 'node:path';
import { runHeadless } from './viewer.mjs';
import { themeDir } from './roots.mjs';
import { repoRoot } from '../repo-root.mjs';

const REPO = repoRoot(import.meta.url);
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

test('headless mode writes eight PNGs, the color pair changes them, and the dark runs end with the dark mode sheet', { timeout: 800_000 }, async () => {
  const darkSheet = readFileSync(path.join(themeDir('pennant'), 'modes/dark.css'), 'utf8');
  /** @type {string[]} */
  const sheets = [];
  const shots = await runHeadless({
    root: REPO,
    theme: 'pennant',
    pages: ['/commonmark-blocks'],
    widths: [390, 1440],
    options: { colors: ['fireweed', 'navy'] },
    inspect: (shot, _body, siteDir) => {
      if (shot.mode === 'dark') sheets.push(readFileSync(path.join(siteDir, 'src/site/theme-options.css'), 'utf8'));
    },
  });
  assert.equal(shots.length, 8, 'two widths, two modes, two color pairs');
  const files = new Set(shots.map((shot) => shot.file));
  assert.equal(files.size, 8, 'each shot names its own file');
  for (const shot of shots) {
    assert.equal(shot.status, 200, `${shot.page} at ${shot.width}`);
    assert.deepEqual(shot.consoleErrors, []);
    assert.equal(shot.theme, 'pennant');
    assert.ok(readFileSync(shot.file).subarray(0, 8).equals(PNG_MAGIC), `${shot.file} is a PNG`);
  }
  const png = (/** @type {string} */ colors, /** @type {string} */ mode, /** @type {number} */ width) => {
    const shot = shots.find((s) => s.options.colors === colors && s.mode === mode && s.width === width);
    assert.ok(shot, `a shot for ${colors} ${mode} ${width}`);
    return readFileSync(shot.file);
  };
  for (const mode of ['light', 'dark']) {
    for (const width of [390, 1440]) {
      assert.ok(!png('fireweed', mode, width).equals(png('navy', mode, width)), `the color pairs differ at ${mode} ${width}`);
    }
  }
  assert.equal(sheets.length, 4, 'two color pairs and two widths make four dark runs');
  for (const sheet of sheets) assert.ok(sheet.endsWith(darkSheet), 'the dark runs end with modes/dark.css');
});
