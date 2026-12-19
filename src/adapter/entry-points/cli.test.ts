import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const builtCliPath = path.resolve(
  __dirname,
  '../../../dist/adapter/entry-points/cli.js',
);

const missingInputPath = path.join(
  os.tmpdir(),
  'merge-graphql-cli-does-not-exist',
  'missing-input.graphql',
);

const runBuiltCli = (args: string[]) =>
  spawnSync(process.execPath, [builtCliPath, ...args], {
    encoding: 'utf8',
  });

describe('built CLI process', () => {
  beforeAll(() => {
    if (!fs.existsSync(builtCliPath)) {
      throw new Error(
        `Built CLI not found at ${builtCliPath}. Run "npm run build" first.`,
      );
    }
  });

  test('writes merged SDL to stdout and exits with 0', () => {
    const directoryPath = fs.mkdtempSync(
      path.join(os.tmpdir(), 'merge-graphql-cli-'),
    );
    const firstInputPath = path.join(directoryPath, 'first.graphql');
    const secondInputPath = path.join(directoryPath, 'second.graphql');

    try {
      fs.writeFileSync(firstInputPath, 'type Query { a: String }', 'utf8');
      fs.writeFileSync(secondInputPath, 'type Query { b: Int }', 'utf8');

      const result = runBuiltCli(['-i', firstInputPath, '-i', secondInputPath]);

      expect(result.status).toBe(0);
      expect(result.stdout.replace(/\s+/g, ' ').trim()).toContain(
        'type Query { a: String b: Int }',
      );
      expect(result.stderr).toBe('');
    } finally {
      fs.rmSync(directoryPath, { recursive: true, force: true });
    }
  });

  test('writes to the output file and prints nothing with exit code 0', () => {
    const directoryPath = fs.mkdtempSync(
      path.join(os.tmpdir(), 'merge-graphql-cli-'),
    );
    const inputPath = path.join(directoryPath, 'input.graphql');
    const outputPath = path.join(directoryPath, 'output.graphql');

    try {
      fs.writeFileSync(inputPath, 'type Query { a: String }', 'utf8');

      const result = runBuiltCli([
        '--input',
        inputPath,
        '--output',
        outputPath,
      ]);

      expect(result.status).toBe(0);
      expect(result.stdout).toBe('');
      expect(result.stderr).toBe('');
      expect(fs.readFileSync(outputPath, 'utf8')).toBe(
        'type Query {\n  a: String\n}\n\nschema {\n  query: Query\n}\n',
      );
    } finally {
      fs.rmSync(directoryPath, { recursive: true, force: true });
    }
  });

  test.each([
    {
      name: 'no arguments',
      args: [],
      expectedStderr: 'At least one input path is required',
    },
    {
      name: 'unknown option',
      args: ['--unknown'],
      expectedStderr: 'Unknown option: --unknown',
    },
    {
      name: 'unreadable input file',
      args: ['--input', missingInputPath],
      expectedStderr: `Unable to read input file ${missingInputPath}`,
    },
  ])(
    'prints the error to stderr, nothing to stdout, and exits with 1 for $name',
    ({ args, expectedStderr }) => {
      const result = runBuiltCli(args);

      expect(result.status).toBe(1);
      expect(result.stdout).toBe('');
      expect(result.stderr).toContain(expectedStderr);
    },
  );
});
