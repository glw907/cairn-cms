// cairn-cms: the one place the library starts a process. Every command that runs another program
// calls `runChild`, so what a child may do is decided in one file. It runs the program directly,
// never through a shell, so no argument is read as shell syntax.
import { spawn } from 'node:child_process';

/** What a finished process left behind. */
export interface ChildResult {
  /** The exit code; 128 for a process a signal stopped. */
  readonly code: number;
  readonly stdout: string;
  readonly stderr: string;
}

/** Where a process runs and what it reads. */
export interface ChildOptions {
  /** The folder the process runs in. */
  readonly cwd: string;
  /** The text written to its standard input, which then closes. */
  readonly input?: string;
}

/**
 * Runs a program to its end and collects what it printed. A non-zero exit is a result, not a throw.
 * @param command - the program, found on `PATH`
 * @param args - its arguments
 * @param options - where it runs and what it reads
 * @returns the exit code and both streams
 * @throws Node's spawn error when the program can't be started
 */
export function runChild(command: string, args: readonly string[], options: ChildOptions): Promise<ChildResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd: options.cwd });
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8').on('data', (chunk: string) => (stdout += chunk));
    child.stderr.setEncoding('utf8').on('data', (chunk: string) => (stderr += chunk));
    // A program that exits without reading its input closes the pipe; its exit code says why.
    child.stdin.on('error', () => {});
    child.stdin.end(options.input ?? '');
    child.on('error', reject);
    child.on('close', (code) => resolve({ code: code ?? 128, stdout, stderr }));
  });
}

/** What a child printed, for a message: both streams, stdout first. */
export function childOutput(result: ChildResult): string {
  return [result.stdout, result.stderr].map((text) => text.trim()).filter((text) => text !== '').join('\n');
}
