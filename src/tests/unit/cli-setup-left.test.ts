// cairn-cms: what the finished screen says setup left in place, and what it says still needs the owner.
import { expect, it } from 'vitest';
import { listFinished } from '../../lib/cli/setup/left.js';
import type { RunFile } from '../../lib/cli/setup/run-file.js';

const LINK = 'https://github.com/example/field-notes/actions';
const FACTS = { workflowLink: LINK, hasSignIn: true, signInLink: 'https://www.example.com/admin/auth/confirm?token=t' };

it('names only the cleaning up that happened', () => {
  const lastLine = (run: RunFile, hasSignIn = true) => listFinished(run, { ...FACTS, hasSignIn }).left.at(-1);
  expect(lastLine({})).toContain("deleted the app's key file and signed out of Cloudflare");
  expect(lastLine({}, false)).not.toContain('signed out');
  expect(lastLine({ attention: ['sign-out-failed'] })).not.toContain('signed out');
  expect(lastLine({ attention: ['key-file-kept'] })).not.toContain('deleted');
  expect(lastLine({ attention: ['key-file-kept', 'sign-out-failed'] })).toBeUndefined();
});

it('says what each thing that needs the owner is, with where to look', () => {
  const leftBehind = [{ kind: 'app' as const, name: 'cairn-old', link: 'https://github.com/settings/apps/cairn-old' }];
  const { attention } = listFinished({ attention: ['workflow-failed', 'mail-refused'], leftBehind }, FACTS);
  expect(attention).toHaveLength(3);
  expect(attention[0]).toContain(LINK);
  expect(attention[1]).toContain('the link above');
  expect(attention[2]).toContain('https://github.com/settings/apps/cairn-old');
  expect(listFinished({ attention: ['mail-refused'] }, { ...FACTS, signInLink: undefined }).attention.join()).not.toContain('above');
});
