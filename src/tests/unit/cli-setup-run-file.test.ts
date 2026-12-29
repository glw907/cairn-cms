// cairn-cms: setup's run file. Each case writes through the module or by hand in a scratch folder, and
// reads back what the folder holds.
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { makePrivateDir } from '../../lib/cli/setup/key-file.js';
import { readRunFile, readRunFileNow, updateRunFile, type RunFile } from '../../lib/cli/setup/run-file.js';

const ANSWERS = {
  siteName: 'Harbor',
  kind: 'personal',
  theme: 'waymark',
  themeOptions: { accent: 'blue' },
  aiPosture: 'decline',
  address: 'harbor.example.com',
  email: 'ada@example.com',
} as const;
const FULL: RunFile = {
  answers: ANSWERS,
  cloudflare: { accountId: 'a1', accountName: 'Ada', zoneId: 'z1', zoneName: 'example.com', databaseId: 'd1', deployed: true },
  github: {
    appId: 1,
    appSlug: 'cairn-harbor',
    clientId: 'Iv1',
    ownerId: 2,
    ownerLogin: 'ada',
    installationId: 3,
    repositoryId: 4,
    repositoryName: 'harbor',
  },
  deployToken: { id: 't1', stored: false },
  signIn: { expiresAt: 1_800_000_000_000 },
  attention: ['mail-refused', 'key-file-kept'],
  leftBehind: [{ kind: 'GitHub App', name: 'cairn-old', link: 'https://github.com/settings/apps/cairn-old/advanced' }],
};

let site: string;
let file: string;

beforeEach(() => {
  site = mkdtempSync(join(tmpdir(), 'cairn-run-file-'));
  file = join(site, '.cairn/run.json');
});
afterEach(() => {
  rmSync(site, { recursive: true, force: true });
});

describe('the run file', () => {
  it('saves what a run learns and reads it back', async () => {
    expect(await readRunFile(site)).toEqual({});
    expect(readdirSync(site)).toEqual([]);

    await updateRunFile(site, () => ({ answers: ANSWERS }));
    // The file holds the owner's email, so its folder is private from the start.
    expect(statSync(join(site, '.cairn')).mode & 0o777).toBe(0o700);
    // A site's folder that setup makes is as open as any other new one.
    mkdirSync(join(site, 'usual'));
    await updateRunFile(join(site, 'made'), () => ({}));
    expect(statSync(join(site, 'made')).mode).toBe(statSync(join(site, 'usual')).mode);
    await updateRunFile(site, (run) => ({ ...run, github: { appId: 1 } }));
    expect(await readRunFile(site)).toEqual({ answers: ANSWERS, github: { appId: 1 } });

    // A lost app's ids are cleared, and the rest stays.
    const cleared = await updateRunFile(site, (run) => ({ ...run, github: undefined }));
    expect(cleared).toEqual({ answers: ANSWERS });
    expect(await readRunFile(site)).toEqual(cleared);

    await updateRunFile(site, () => FULL);
    expect(await readRunFile(site)).toEqual(FULL);
  });

  it('refuses a key its schema does not name', async () => {
    await updateRunFile(site, () => FULL);
    const before = readFileSync(file, 'utf8');
    const planted = 'planted-secret';
    const changes: [object, string][] = [
      [{ token: planted }, 'token'],
      [{ answers: { ...ANSWERS, token: planted } }, 'answers.token'],
      [{ cloudflare: { token: planted } }, 'cloudflare.token'],
      [{ github: { pem: planted } }, 'github.pem'],
      [{ deployToken: { id: 't1', stored: true, value: planted } }, 'deployToken.value'],
      [{ signIn: { expiresAt: 1, link: planted } }, 'signIn.link'],
      [{ leftBehind: [{ kind: 'a', name: 'b', link: 'c', key: planted }] }, 'leftBehind.0.key'],
    ];
    for (const [change, path] of changes) {
      const err: unknown = await updateRunFile(site, () => change as RunFile).catch((thrown: unknown) => thrown);
      expect(err).toMatchObject({ conditionId: 'setup.inputs-invalid', message: expect.stringContaining(`${path} isn't expected`) });
      expect(String(err)).not.toContain(planted);
      expect(readFileSync(file, 'utf8')).toBe(before);
    }
  });

  it('a damaged file is setup.state-unreadable', async () => {
    mkdirSync(join(site, '.cairn'));
    const damaged = [
      ['{"answers":', "isn't valid JSON"],
      ['[]', 'must be object'],
      ['{"token":"x"}', "token isn't expected"],
      ['{"github":{"appId":"one"}}', 'github.appId must be integer'],
      ['{"attention":["other"]}', "attention.0 isn't one of"],
    ];
    for (const [text, where] of damaged) {
      writeFileSync(file, text);
      const refusal = { conditionId: 'setup.state-unreadable', message: expect.stringMatching(/^\.cairn\/run\.json /) };
      await expect(readRunFile(site)).rejects.toMatchObject(refusal);
      await expect(readRunFile(site)).rejects.toThrow(where);
      await expect(updateRunFile(site, () => FULL)).rejects.toMatchObject(refusal);
      expect(readFileSync(file, 'utf8')).toBe(text);
    }
  });

  it('reads at once what it saved, and nothing from a file it would refuse', async () => {
    expect(readRunFileNow(site)).toEqual({});
    await updateRunFile(site, () => ({ ...FULL, finishedRows: 4 }));
    expect(readRunFileNow(site)).toEqual({ ...FULL, finishedRows: 4 });
    for (const text of ['{', '{"token":"x"}']) {
      writeFileSync(file, text);
      expect(readRunFileNow(site)).toEqual({});
    }
  });

  it('saves while another of setup\'s files is written', async () => {
    const saves = Array.from({ length: 20 }, (_, appId) => [
      makePrivateDir(site),
      updateRunFile(site, () => ({ github: { appId } })),
    ]);
    await expect(Promise.all(saves.flat())).resolves.toBeDefined();
    expect(readFileSync(join(site, '.cairn/.gitignore'), 'utf8')).toBe('*\n');
  });

  it('writes through a temporary file and a rename', async () => {
    await updateRunFile(site, () => ({ github: { appId: 1 } }));
    const first = statSync(file).ino;
    await updateRunFile(site, () => ({ github: { appId: 2 } }));
    // A write in place keeps the inode, and a rename brings the temporary file's.
    expect(statSync(file).ino).not.toBe(first);
    expect(readdirSync(join(site, '.cairn'))).toEqual(['run.json']);

    // With the temporary file's path taken, the write stops and the saved file is whole.
    mkdirSync(join(site, '.cairn/unfinished.tmp'));
    await expect(updateRunFile(site, () => ({ github: { appId: 3 } }))).rejects.toThrow();
    expect(await readRunFile(site)).toEqual({ github: { appId: 2 } });
  });
});
