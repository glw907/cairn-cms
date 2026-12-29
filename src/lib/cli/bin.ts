#!/usr/bin/env node
// cairn-cms: the `cairn` bin. It runs one invocation through the frame and prints the outcome;
// the frame and the command modules hold every decision.
import { runCli } from './frame.js';
import { printOutcome } from './report/print.js';

const streams = { input: process.stdin, output: process.stdout, env: process.env };
printOutcome(await runCli(process.argv.slice(2), { streams }));
