// cairn-cms: the file that holds the GitHub App's private key during setup. Each case runs in a scratch
// folder with a made-up key. The Windows case sets `process.platform`, since the suites run on Linux.
import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { open } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { APP_KEY_PATH, deleteAppKey, readAppKey, writeAppKey } from '../../lib/cli/setup/key-file.js';

// The mode each file is created with, which the finished file can't show.
vi.mock('node:fs/promises', async (load) => {
  const real = await load<typeof import('node:fs/promises')>();
  return { ...real, open: vi.fn(real.open) };
});

const PEM = 'made-up key\nof two lines\n';
const KEY = Buffer.from(PEM).toString('base64');
const REFUSED = { conditionId: 'setup.key-file-refused' };

let site: string;
let folder: string;
let file: string;

const mode = (path: string): number => statSync(path).mode & 0o777;

beforeEach(() => {
  site = mkdtempSync(join(tmpdir(), 'cairn-key-file-'));
  folder = join(site, '.cairn');
  file = join(site, APP_KEY_PATH);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  rmSync(site, { recursive: true, force: true });
});

/** Puts a file at the key's path, in a private folder, at exactly this mode. */
function putKey(text: string, fileMode = 0o600): void {
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  writeFileSync(file, text);
  chmodSync(file, fileMode);
}

describe('the key file', () => {
  it('makes .cairn private and narrows a looser one before it writes', async () => {
    await writeAppKey(site, PEM);
    expect(mode(folder)).toBe(0o700);
    rmSync(folder, { recursive: true });

    mkdirSync(folder);
    chmodSync(folder, 0o755);
    // A folder where the ignore rule belongs stops the first write, after the mode is narrowed.
    mkdirSync(join(folder, '.gitignore'));
    await expect(writeAppKey(site, PEM)).rejects.toThrow();
    expect(mode(folder)).toBe(0o700);
    expect(existsSync(file)).toBe(false);
    rmSync(folder, { recursive: true });

    // A linked folder could be one that others read.
    const elsewhere = join(site, 'elsewhere');
    mkdirSync(elsewhere);
    symlinkSync(elsewhere, folder);
    await expect(writeAppKey(site, PEM)).rejects.toMatchObject(REFUSED);
    expect(readdirSync(elsewhere)).toEqual([]);
    rmSync(folder);

    mkdirSync(folder);
    vi.spyOn(process, 'geteuid').mockReturnValue(statSync(folder).uid + 1);
    await expect(writeAppKey(site, PEM)).rejects.toMatchObject(REFUSED);
    expect(readdirSync(folder)).toEqual([]);
  });

  it('writes .cairn/.gitignore before the key', async () => {
    const rule = join(folder, '.gitignore');
    // A key file in the way stops the second write, and the rule is already there.
    putKey('mine');
    await expect(writeAppKey(site, PEM)).rejects.toMatchObject(REFUSED);
    expect(readFileSync(rule, 'utf8')).toBe('*\n');
    rmSync(folder, { recursive: true });

    // A link at the rule's path is replaced and never written through.
    mkdirSync(folder);
    const target = join(site, 'target');
    writeFileSync(target, 'mine');
    symlinkSync(target, rule);
    symlinkSync(target, join(folder, 'unfinished.tmp'));
    await writeAppKey(site, PEM);
    expect(lstatSync(rule).isFile()).toBe(true);
    expect(readFileSync(rule, 'utf8')).toBe('*\n');
    expect(readFileSync(target, 'utf8')).toBe('mine');
  });

  it('creates the key file once, at mode 0600, and refuses a file or link already there with setup.key-file-refused', async () => {
    await writeAppKey(site, PEM);
    expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual({ GITHUB_APP_PRIVATE_KEY_B64: KEY });
    expect(mode(file)).toBe(0o600);
    expect(open).toHaveBeenCalledWith(file, 'wx', 0o600);
    expect(await readAppKey(site)).toBe(KEY);

    const before = readFileSync(file, 'utf8');
    const err: unknown = await writeAppKey(site, 'another key').catch((thrown: unknown) => thrown);
    expect(err).toMatchObject(REFUSED);
    expect(String(err)).not.toContain('another key');
    expect(readFileSync(file, 'utf8')).toBe(before);

    // One link has a target and the other has none, which a plain create would make.
    for (const target of [join(site, 'target'), join(site, 'absent')]) {
      rmSync(file);
      writeFileSync(join(site, 'target'), 'mine');
      symlinkSync(target, file);
      await expect(writeAppKey(site, PEM)).rejects.toMatchObject(REFUSED);
      expect(readFileSync(join(site, 'target'), 'utf8')).toBe('mine');
      expect(existsSync(join(site, 'absent'))).toBe(false);
    }
    rmSync(file);

    // A disk that ignores modes reports the file as open to everyone, so no key is written to it.
    const handle = await open(join(site, 'target'));
    const methods = Object.getPrototypeOf(handle) as typeof handle;
    const wide = await handle.stat();
    await handle.close();
    wide.mode = 0o100644;
    vi.spyOn(methods, 'stat').mockResolvedValueOnce(wide);
    const write = vi.spyOn(methods, 'writeFile');
    await expect(writeAppKey(site, PEM)).rejects.toMatchObject(REFUSED);
    expect(write.mock.calls.flat().join()).not.toContain(KEY);
    expect(existsSync(file)).toBe(false);
  });

  it('a read refuses a link, another owner, and a wider mode', async () => {
    expect(await readAppKey(site)).toBeUndefined();
    const text = JSON.stringify({ GITHUB_APP_PRIVATE_KEY_B64: KEY });
    putKey(text);
    expect(await readAppKey(site)).toBe(KEY);

    for (const wide of [0o640, 0o604, 0o620, 0o700]) {
      chmodSync(file, wide);
      await expect(readAppKey(site)).rejects.toMatchObject(REFUSED);
    }
    chmodSync(file, 0o600);

    // The folder's owner is checked first, then the path's, then the open file's. Another user's private
    // file can't be opened, and it's refused by its owner all the same.
    const { uid } = statSync(file);
    const another = { ...REFUSED, message: expect.stringContaining(`${APP_KEY_PATH} belongs to another user`) };
    const user = vi.spyOn(process, 'geteuid');
    chmodSync(file, 0);
    user.mockReturnValueOnce(uid).mockReturnValueOnce(uid + 1);
    await expect(readAppKey(site)).rejects.toMatchObject(another);
    chmodSync(file, 0o600);
    user.mockReturnValueOnce(uid).mockReturnValueOnce(uid).mockReturnValueOnce(uid + 1);
    await expect(readAppKey(site)).rejects.toMatchObject(another);
    user.mockRestore();
    expect(await readAppKey(site)).toBe(KEY);

    // Both links lead to a private file of the owner's, so only the link is wrong.
    const real = join(site, 'real');
    mkdirSync(real, { mode: 0o700 });
    writeFileSync(join(real, 'app-key.json'), text, { mode: 0o600 });
    rmSync(file);
    symlinkSync(join(real, 'app-key.json'), file);
    await expect(readAppKey(site)).rejects.toMatchObject(REFUSED);
    rmSync(folder, { recursive: true });
    symlinkSync(real, folder);
    await expect(readAppKey(site)).rejects.toMatchObject(REFUSED);
    rmSync(folder);

    // A damaged file is refused too, and the error quotes none of it.
    for (const damaged of [`{"GITHUB_APP_PRIVATE_KEY_B64":"${KEY}`, KEY, 'null', '{}', '{"GITHUB_APP_PRIVATE_KEY_B64":""}']) {
      putKey(damaged);
      const err = await readAppKey(site).catch((thrown: unknown) => thrown as Error);
      expect(err).toMatchObject(REFUSED);
      expect(String(err)).not.toContain(KEY.slice(0, 8));
      expect((err as Error).cause).toBeUndefined();
    }
  });

  it('deletes the key file', async () => {
    await writeAppKey(site, PEM);
    await deleteAppKey(site);
    expect(readdirSync(folder)).toEqual(['.gitignore']);
    expect(await readAppKey(site)).toBeUndefined();
    await deleteAppKey(site);

    // A linked folder's file isn't setup's to delete.
    const elsewhere = join(site, 'elsewhere');
    mkdirSync(elsewhere);
    writeFileSync(join(elsewhere, 'app-key.json'), 'mine');
    rmSync(folder, { recursive: true });
    symlinkSync(elsewhere, folder);
    await expect(deleteAppKey(site)).rejects.toMatchObject(REFUSED);
    expect(readdirSync(elsewhere)).toEqual(['app-key.json']);
  });

  it('on Windows the mode checks are skipped', async () => {
    vi.stubGlobal('process', Object.create(process, { platform: { value: 'win32' }, geteuid: { value: undefined } }));
    putKey(JSON.stringify({ GITHUB_APP_PRIVATE_KEY_B64: KEY }), 0o666);
    chmodSync(folder, 0o755);
    expect(await readAppKey(site)).toBe(KEY);

    // A file already there is still refused, and so is a link.
    await expect(writeAppKey(site, PEM)).rejects.toMatchObject(REFUSED);
    expect(mode(folder)).toBe(0o755);
    rmSync(file);
    symlinkSync(join(site, 'absent'), file);
    await expect(readAppKey(site)).rejects.toMatchObject(REFUSED);
    rmSync(file);

    // A new file there reports a wide mode, and the key is still saved.
    const handle = await open(site);
    const methods = Object.getPrototypeOf(handle) as typeof handle;
    const wide = await handle.stat();
    await handle.close();
    wide.mode = 0o100666;
    vi.spyOn(methods, 'stat').mockResolvedValueOnce(wide);
    await writeAppKey(site, PEM);
    expect(await readAppKey(site)).toBe(KEY);
  });
});
