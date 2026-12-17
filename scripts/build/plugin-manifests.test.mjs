import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { repoRoot } from '../repo-root.mjs';

const root = repoRoot(import.meta.url);
const readJson = (rel) => JSON.parse(readFileSync(path.join(root, rel), 'utf8'));

test('the cairn marketplace lists the one plugin that its manifest names', () => {
  const marketplace = readJson('.claude-plugin/marketplace.json');
  assert.equal(marketplace.name, 'cairn');
  assert.deepEqual(
    marketplace.plugins.map((p) => p.name),
    ['cairn'],
  );
  const plugin = readJson('plugins/cairn/.claude-plugin/plugin.json');
  assert.equal(plugin.name, 'cairn');
  assert.equal(marketplace.plugins[0].source, './plugins/cairn');
});

test('the root readme opens with the agent setup section', () => {
  const firstH2 = readFileSync(path.join(root, 'README.md'), 'utf8')
    .split('\n')
    .find((line) => line.startsWith('## '));
  assert.equal(firstH2, '## Setting up with an agent', 'README.md opens with the wrong section');
});
