import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { mergeGraphqlFiles } from './mergeGraphqlFiles';

const collapseWhitespace = (sdl: string) => sdl.replace(/\s+/g, ' ').trim();

describe('mergeGraphqlFiles', () => {
  test('reads UTF-8 input files, returns merged SDL, and overwrites output', () => {
    const directoryPath = fs.mkdtempSync(
      path.join(os.tmpdir(), 'merge-graphql-'),
    );
    const firstInputPath = path.join(directoryPath, 'first.graphql');
    const secondInputPath = path.join(directoryPath, 'second.graphql');
    const outputPath = path.join(directoryPath, 'merged.graphql');

    try {
      fs.writeFileSync(firstInputPath, 'type Query { a: String }', 'utf8');
      fs.writeFileSync(secondInputPath, 'type Query { b: Int }', 'utf8');
      fs.writeFileSync(outputPath, 'old content', 'utf8');

      const result = mergeGraphqlFiles({
        inputPaths: [firstInputPath, secondInputPath],
        outputPath,
      });

      expect(collapseWhitespace(result)).toContain(
        'type Query { a: String b: Int }',
      );
      expect(fs.readFileSync(outputPath, 'utf8')).toBe(result);
    } finally {
      fs.rmSync(directoryPath, { recursive: true, force: true });
    }
  });

  test('reports the missing input path', () => {
    const directoryPath = fs.mkdtempSync(
      path.join(os.tmpdir(), 'merge-graphql-'),
    );
    const missingInputPath = path.join(directoryPath, 'missing.graphql');

    try {
      expect(() =>
        mergeGraphqlFiles({ inputPaths: [missingInputPath] }),
      ).toThrow(missingInputPath);
    } finally {
      fs.rmSync(directoryPath, { recursive: true, force: true });
    }
  });
});
