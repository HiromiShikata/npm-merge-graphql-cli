import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runCli } from './runCli';

describe('runCli', () => {
  test('writes merged SDL to stdout when no output is supplied', () => {
    const directoryPath = fs.mkdtempSync(
      path.join(os.tmpdir(), 'merge-graphql-'),
    );
    const firstInputPath = path.join(directoryPath, 'first.graphql');
    const secondInputPath = path.join(directoryPath, 'second.graphql');
    const stdout: string[] = [];
    const stderr: string[] = [];

    try {
      fs.writeFileSync(firstInputPath, 'type Query { a: String }', 'utf8');
      fs.writeFileSync(secondInputPath, 'type Query { b: Int }', 'utf8');

      const exitCode = runCli(
        ['-i', firstInputPath, '--input', secondInputPath],
        {
          stdout: (text) => stdout.push(text),
          stderr: (text) => stderr.push(text),
        },
      );

      expect(exitCode).toBe(0);
      expect(stdout.join(' ').replace(/\s+/g, ' ').trim()).toContain(
        'type Query { a: String b: Int }',
      );
      expect(stderr).toEqual([]);
    } finally {
      fs.rmSync(directoryPath, { recursive: true, force: true });
    }
  });

  test('writes to the output path without stdout', () => {
    const directoryPath = fs.mkdtempSync(
      path.join(os.tmpdir(), 'merge-graphql-'),
    );
    const inputPath = path.join(directoryPath, 'input.graphql');
    const outputPath = path.join(directoryPath, 'output.graphql');
    const stdout: string[] = [];
    const stderr: string[] = [];

    try {
      fs.writeFileSync(inputPath, 'type Query { a: String }', 'utf8');

      const exitCode = runCli(['--input', inputPath, '--output', outputPath], {
        stdout: (text) => stdout.push(text),
        stderr: (text) => stderr.push(text),
      });

      expect(exitCode).toBe(0);
      expect(stdout).toEqual([]);
      expect(stderr).toEqual([]);
      expect(fs.readFileSync(outputPath, 'utf8')).toContain('type Query');
    } finally {
      fs.rmSync(directoryPath, { recursive: true, force: true });
    }
  });

  test.each([
    {
      name: 'missing input',
      args: [],
      setup: () => undefined,
      message: 'input',
    },
    {
      name: 'unknown option',
      args: ['--unknown'],
      setup: () => undefined,
      message: 'unknown',
    },
    {
      name: 'option without value',
      args: ['--input'],
      setup: () => undefined,
      message: 'input',
    },
    {
      name: 'unreadable file',
      args: ['--input', 'missing.graphql'],
      setup: () => undefined,
      message: 'missing.graphql',
    },
    {
      name: 'invalid SDL',
      args: ['--input', 'invalid.graphql'],
      setup: () => undefined,
      message: 'invalid',
    },
  ])('$name returns an error', ({ args, setup, message }) => {
    const directoryPath = fs.mkdtempSync(
      path.join(os.tmpdir(), 'merge-graphql-'),
    );
    const stdout: string[] = [];
    const stderr: string[] = [];
    setup();

    try {
      const actualArgs = args.map((arg) =>
        arg.endsWith('.graphql') && arg === 'invalid.graphql'
          ? path.join(directoryPath, arg)
          : arg,
      );
      if (actualArgs.includes(path.join(directoryPath, 'invalid.graphql'))) {
        fs.writeFileSync(
          path.join(directoryPath, 'invalid.graphql'),
          'type Query {',
          'utf8',
        );
      }

      const exitCode = runCli(actualArgs, {
        stdout: (text) => stdout.push(text),
        stderr: (text) => stderr.push(text),
      });

      expect(exitCode).toBe(1);
      expect(stderr.join(' ')).toMatch(new RegExp(message, 'i'));
      expect(stdout).toEqual([]);
    } finally {
      fs.rmSync(directoryPath, { recursive: true, force: true });
    }
  });
});
