// The control page's "Run the check" action: the page offers it, and its answer is the check's JSON
// document, valid against schema/cairn-theme-check.schema.json.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import path from 'node:path';
import Ajv2020 from 'ajv/dist/2020.js';
import { startInteractive } from './viewer/interactive.mjs';
import { repoRoot } from '../repo-root.mjs';

const REPO = repoRoot(import.meta.url);

test('the check action runs on the loaded theme and answers a document that matches the schema', { timeout: 800_000 }, async () => {
  const viewer = await startInteractive({ root: REPO, theme: 'waymark' });
  try {
    const html = await (await fetch(viewer.controlUrl)).text();
    assert.ok(html.includes('action="/api/check"') && html.includes('>Run the check</button>'), 'the page offers the action');

    // `audit` makes a showcase copy, which a check run inside the viewer's own process would delete
    // along with the site the viewer serves; the action runs the check as a child process.
    const rules = ['manifest-schema', 'paths-required', 'paths-unlisted', 'tokens-stale', 'tokens-required', 'fonts', 'external-host', 'audit'];
    const response = await fetch(`${viewer.controlUrl}/api/check`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ rules: rules.join(',') }),
    });
    assert.equal(response.status, 200);
    const body = await response.json();

    const schema = JSON.parse(readFileSync(path.join(REPO, 'schema/cairn-theme-check.schema.json'), 'utf8'));
    const validate = new Ajv2020({ strict: false }).compile(schema);
    assert.ok(validate(body), JSON.stringify(validate.errors));
    assert.equal(body.theme, 'waymark');
    assert.deepEqual([...body.rules].sort(), [...rules].sort());
    assert.equal(body.verdict, 'pass');
    assert.equal((await fetch(`${viewer.siteUrl}/`)).status, 200, 'the viewer still serves its site after the check');
  } finally {
    viewer.stop();
  }
});
