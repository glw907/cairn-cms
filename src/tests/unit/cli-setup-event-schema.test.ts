// cairn-cms: what `schema/cairn-setup-event.schema.json` refuses, so that an event can't carry a secret where a person's
// link or code belongs.
import { readFileSync } from 'node:fs';
import { Ajv2020 } from 'ajv/dist/2020.js';
import { expect, it } from 'vitest';

const validate = new Ajv2020({ strict: false }).compile(JSON.parse(readFileSync('schema/cairn-setup-event.schema.json', 'utf8')));
const event = { schemaVersion: 1, timestamp: '2027-01-02T03:04:05.000Z', step: 'cloudflare' };
const waiting = { ...event, kind: 'waiting', waiting: 'approve-cloudflare', sentence: 'Approve it.' };

it('an event takes a link and an end only while it waits, and a code only for Cloudflare', () => {
  const page = { link: 'https://dash.cloudflare.com/', until: '2027-01-02T03:19:05.000Z' };
  expect(validate({ ...waiting, ...page, code: 'ABCD-EFGH' }), JSON.stringify(validate.errors)).toBe(true);
  expect(validate({ ...waiting, ...page, waiting: 'approve-create-app' })).toBe(true);
  expect(validate({ ...waiting, waiting: 'approve-create-app', code: 'ABCD-EFGH' })).toBe(false);
  for (const extra of [{ link: page.link }, { until: page.until }, { code: 'ABCD-EFGH', waiting: 'approve-cloudflare' }]) {
    expect(validate({ ...event, kind: 'step_done', ...extra }), Object.keys(extra)[0]).toBe(false);
  }
});

it("a summary refuses a sign-in link as the admin's address", () => {
  const texts = ['siteName', 'repository', 'worker', 'database', 'bucket', 'app', 'folder', 'zone', 'ownerEmail', 'theme', 'themeDescription'];
  const summary = { ...Object.fromEntries(texts.map((name) => [name, 'text'])), addresses: [], posture: 'decline', opened: true, credential: 'approval' };
  const finish = (admin: string) => validate({ ...event, kind: 'summary', summary: { ...summary, admin } });
  expect(finish('https://notes.example.org/admin'), JSON.stringify(validate.errors)).toBe(true);
  expect(finish('https://notes.example.org/admin/auth/confirm?token=planted')).toBe(false);
});
