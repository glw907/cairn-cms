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
  const github = { ...waiting, waiting: 'approve-create-app' };
  expect(validate({ ...github, link: 'http://127.0.0.1:4567/' })).toBe(true);
  expect(validate({ ...github, code: 'ABCD-EFGH' })).toBe(false);
  for (const extra of [{ link: page.link }, { until: page.until }, { code: 'ABCD-EFGH', waiting: 'approve-cloudflare' }]) {
    expect(validate({ ...event, kind: 'step_done', ...extra }), Object.keys(extra)[0]).toBe(false);
  }
});

it("a waiting event refuses a sign-in link, the local page's key, and a code of another form", () => {
  const links = ['https://notes.example.org/admin/auth/confirm?token=planted', 'http://127.0.0.1:4567/?key=planted', 'https://dash.cloudflare.com.example.org/'];
  for (const link of links) expect(validate({ ...waiting, link }), link).toBe(false);
  expect(validate({ ...waiting, code: 'planted-device-code' })).toBe(false);
});

it("a summary refuses a sign-in link as the admin's address", () => {
  const texts = ['siteName', 'repository', 'worker', 'database', 'bucket', 'app', 'folder', 'zone', 'ownerEmail', 'theme', 'themeDescription'];
  const summary = { ...Object.fromEntries(texts.map((name) => [name, 'text'])), addresses: [], posture: 'decline', opened: true, credential: 'approval' };
  const finish = (admin: string) => validate({ ...event, kind: 'summary', summary: { ...summary, admin } });
  expect(finish('https://notes.example.org/admin'), JSON.stringify(validate.errors)).toBe(true);
  expect(finish('https://notes.example.org/admin/auth/confirm?token=planted')).toBe(false);
});
