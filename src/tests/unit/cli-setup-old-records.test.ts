// cairn-cms: the records an earlier version of cairn left. Each case passes an environment whose home is
// a scratch folder, so no case reads the real one.
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { deleteOldRecords, findOldRecords } from '../../lib/cli/setup/old-records.js';

let home: string;

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), 'cairn-old-records-'));
});
afterEach(() => {
  vi.unstubAllGlobals();
  rmSync(home, { recursive: true, force: true });
});

/** Makes a folder under the scratch home that holds these files, and returns its path. */
function putFolder(path: string, names: readonly string[]): string {
  const folder = join(home, path);
  mkdirSync(folder, { recursive: true });
  for (const name of names) writeFileSync(join(folder, name), '{}');
  return folder;
}

describe('old wizard records', () => {
  it('finds wizard records in CAIRN_STATE_DIR, then ~/.config/cairn/sites, then the platform folder', async () => {
    const platforms = [
      ['linux', 'xdg/cairn/sites', { HOME: home, XDG_CONFIG_HOME: join(home, 'xdg') }],
      ['darwin', 'Library/Application Support/cairn/sites', { HOME: home }],
      ['win32', 'roaming/cairn/sites', { USERPROFILE: home, APPDATA: join(home, 'roaming') }],
    ] as const;
    for (const [platform, path, env] of platforms) {
      vi.stubGlobal('process', Object.create(process, { platform: { value: platform } }));
      const own = join(home, path);
      expect(await findOldRecords(env)).toEqual({ folder: own, paths: [] });
      putFolder(path, ['b.json', 'a.json', 'notes.txt']);
      expect(await findOldRecords(env)).toEqual({ folder: own, paths: [join(own, 'a.json'), join(own, 'b.json')] });

      const shared = putFolder('.config/cairn/sites', ['c.json']);
      expect(await findOldRecords(env)).toEqual({ folder: shared, paths: [join(shared, 'c.json')] });

      const named = putFolder('state', ['d.json']);
      const withNamed = { ...env, CAIRN_STATE_DIR: named };
      expect(await findOldRecords(withNamed)).toEqual({ folder: named, paths: [join(named, 'd.json')] });
      rmSync(join(home, '.config'), { recursive: true });
      vi.unstubAllGlobals();
    }
    // With no variable for it, Linux keeps settings in `~/.config`.
    vi.stubGlobal('process', Object.create(process, { platform: { value: 'linux' } }));
    expect(await findOldRecords({ HOME: home })).toEqual({ folder: join(home, '.config/cairn/sites'), paths: [] });
  });

  it('deletes each record and leaves tripwire.env', async () => {
    // The folder a person names can be the one that holds the other file.
    const folder = putFolder('.config/cairn', ['one.json', 'two.json', 'tripwire.env']);
    mkdirSync(join(folder, 'folder.json'));
    symlinkSync(join(folder, 'tripwire.env'), join(folder, 'link.json'));
    const { paths } = await findOldRecords({ HOME: home, CAIRN_STATE_DIR: folder });
    expect(paths).toHaveLength(2);
    await deleteOldRecords(paths);
    expect(readdirSync(folder).sort()).toEqual(['folder.json', 'link.json', 'tripwire.env']);

    // A record that's already gone is no failure.
    await deleteOldRecords(paths);
    expect(existsSync(join(folder, 'tripwire.env'))).toBe(true);
  });
});
