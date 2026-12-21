import { describe, it, expect, vi } from 'vitest';
import { execFileSync } from 'node:child_process';
import { realDeps } from './run.js';

// Every other call reaches the real `execFileSync`; the test replaces one call to read its arguments.
vi.mock('node:child_process', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:child_process')>();
  return { ...actual, execFileSync: vi.fn(actual.execFileSync) };
});

describe('realDeps.putObject', () => {
  it('uploads with cf r2 objects put into the local simulation, from the site folder', () => {
    const run = vi.mocked(execFileSync);
    run.mockImplementationOnce(() => Buffer.from(''));
    const deps = realDeps('/site');
    try {
      deps.putObject('site-media', 'media/00/00112233445566aa.png', '/tmp/f.png', 'image/png');
    } finally {
      deps.cleanup();
    }
    expect(run).toHaveBeenLastCalledWith(
      'npx',
      [
        'cf',
        'r2',
        'objects',
        'put',
        'media/00/00112233445566aa.png',
        '--bucket-name',
        'site-media',
        '--file',
        '/tmp/f.png',
        '--content-type',
        'image/png',
        '--local',
      ],
      { cwd: '/site', stdio: 'pipe' }
    );
  });
});
