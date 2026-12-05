#!/usr/bin/env node
import { runCli } from './runCli';

process.exitCode = runCli(process.argv.slice(2), {
  stdout: process.stdout.write.bind(process.stdout),
  stderr: process.stderr.write.bind(process.stderr),
});
