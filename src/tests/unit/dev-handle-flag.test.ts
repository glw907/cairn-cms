import { afterEach, describe, expect, it, vi } from 'vitest';

// The dev handle reads the dev-flag name from the engine, and its deployed-host refusal keys on
// that name. An engine that names no flag, or an empty one, would read `env[undefined]` and turn
// the refusal off, so the handle refuses to load at all rather than run without it.

const HANDLE = '../../../packages/cairn-cms-dev/src/handle.js';

/** Import a fresh copy of the dev handle against an engine whose flag name is `flag`. */
async function loadHandleWithFlag(flag: unknown): Promise<unknown> {
  vi.resetModules();
  vi.doMock('@glw907/cairn-cms/internal', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    CAIRN_DEV_BACKEND_FLAG: flag,
  }));
  return import(HANDLE);
}

afterEach(() => {
  vi.doUnmock('@glw907/cairn-cms/internal');
  vi.resetModules();
});

describe('the dev handle flag fence', () => {
  it('refuses to load when the engine names no dev flag', async () => {
    await expect(loadHandleWithFlag(undefined)).rejects.toThrow(/dev-backend flag/);
  });

  it('refuses to load when the dev flag name is empty', async () => {
    await expect(loadHandleWithFlag('')).rejects.toThrow(/dev-backend flag/);
  });

  it('loads when the engine names its dev flag (pin)', async () => {
    const mod = (await loadHandleWithFlag('CAIRN_DEV_BACKEND')) as { devBackendHandle?: unknown };
    expect(mod.devBackendHandle).toBeTypeOf('function');
  });
});
