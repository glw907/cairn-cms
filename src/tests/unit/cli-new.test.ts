// cairn-cms: `cairn new`, run in process through the frame. Setup itself is replaced where a test would
// start it, since a whole run has its own tests in `cli-setup-flow.test.ts`.
import { PassThrough } from 'node:stream';
import type { ReadStream } from 'node:tty';
import { afterEach, expect, it, vi } from 'vitest';
import { help } from '../../lib/cli/commands/new.js';
import { runCli } from '../../lib/cli/frame.js';
import { runApply, runLiveSetup } from '../../lib/cli/setup/index.js';
import { asStreams, DARK, fakeTerminal } from './_fake-terminal.js';

vi.mock('../../lib/cli/setup/index.js', async (importOriginal) => {
  const setup = await importOriginal<typeof import('../../lib/cli/setup/index.js')>();
  return { ...setup, runLiveSetup: vi.fn(setup.runLiveSetup), runApply: vi.fn(setup.runApply) };
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.mocked(runLiveSetup).mockReset();
  vi.mocked(runApply).mockReset();
});

/** A terminal the frame can hand to a command, with what is written to it. */
function openStreams(env: Record<string, string> = {}) {
  const fake = fakeTerminal();
  return { streams: asStreams({ ...fake, env: { ...DARK, ...env } }), writes: fake.writes };
}

it('new runs the live flow with the terminal streams and returns its exit code', async () => {
  const { streams } = openStreams();
  vi.mocked(runLiveSetup).mockResolvedValueOnce(130);
  expect(await runCli(['new'], { streams })).toEqual({ exitCode: 130 });
  expect(runLiveSetup).toHaveBeenCalledExactlyOnceWith({ root: process.cwd(), streams, env: streams.env });
});

it('refuses with no terminal: one sentence on stderr, exit 1, and no screen', async () => {
  const said = vi.spyOn(process.stderr, 'write').mockReturnValue(true);
  const { streams, writes } = openStreams();
  const piped = { ...streams, input: new PassThrough() as unknown as ReadStream };
  const outcome = await runCli(['new'], { streams: piped });
  const lines = said.mock.calls.map(([line]) => line);
  expect(outcome).toEqual({ exitCode: 1 });
  expect(lines).toEqual(['Setup needs a terminal. Run npx cairn new in a terminal window, not through a pipe or a script.\n']);
  expect(writes).toEqual([]);

  expect(await runCli(['new'])).toEqual({ exitCode: 1, stderr: expect.stringMatching(/^Setup needs a terminal\. /) });
});

it('refuses over SSH when SSH_CONNECTION or SSH_TTY is set', async () => {
  vi.mocked(runLiveSetup).mockResolvedValue(0);
  for (const [name, value] of [['SSH_CONNECTION', '192.0.2.7 50022 192.0.2.9 22'], ['SSH_TTY', '/dev/pts/3']] as const) {
    const { streams, writes } = openStreams({ [name]: value });
    expect(await runCli(['new'], { streams })).toEqual({
      exitCode: 1,
      stderr:
        "Setup can't run over SSH. The pages you approve open on the computer that runs setup. " +
        'Run setup in a terminal on the computer you browse from.',
    });
    expect(writes).toEqual([]);
  }
  expect(runLiveSetup).not.toHaveBeenCalled();
});

it('takes no option and no positional', async () => {
  const { streams } = openStreams();
  const positional = await runCli(['new', 'my-site'], { streams });
  expect(positional).toEqual({ exitCode: 2, stderr: `cairn new: unexpected argument 'my-site'\n\n${help}` });
  const option = await runCli(['new', '--yes'], { streams });
  expect(option).toEqual({ exitCode: 2, stderr: expect.stringMatching(/^cairn new: Unknown option '--yes'/) });
  expect(runLiveSetup).not.toHaveBeenCalled();
});

it('--apply hands the plan file to the run with no terminal, and exits as the run ended', async () => {
  const { streams, writes } = openStreams();
  const piped = { ...streams, input: new PassThrough() as unknown as ReadStream };
  for (const exitCode of [0, 1, 130]) {
    vi.mocked(runApply).mockResolvedValueOnce({ exitCode });
    expect(await runCli(['new', '--apply', '.cairn/plan.json', '--json'], { streams: piped })).toEqual({ exitCode });
  }
  vi.mocked(runApply).mockResolvedValueOnce({ exitCode: 2, usage: 'This plan is for another folder.' });
  const refused = await runCli(['new', '--apply', '.cairn/plan.json'], { streams: piped });
  expect(refused).toEqual({ exitCode: 2, stderr: `cairn new: This plan is for another folder.\n\n${help}` });
  expect(runApply).toHaveBeenLastCalledWith(expect.objectContaining({ root: process.cwd(), planPath: '.cairn/plan.json', env: streams.env }));
  expect(runLiveSetup).not.toHaveBeenCalled();
  expect(writes).toEqual([]);
});

it('--apply is stopped by a signal, with exit 130', async () => {
  const { streams } = openStreams();
  const before = process.listenerCount('SIGINT');
  vi.mocked(runApply).mockImplementationOnce(async ({ signal }) => {
    process.emit('SIGINT');
    return { exitCode: signal?.aborted ? 130 : 0 };
  });
  expect(await runCli(['new', '--apply=plan.json'], { streams })).toEqual({ exitCode: 130 });
  expect(process.listenerCount('SIGINT')).toBe(before);
});
