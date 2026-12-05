import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

jest.setTimeout(120000);

type PackageManifest = {
  types: string;
  main: string;
  bin: string | Record<string, string>;
};

const repositoryRootPath = path.resolve(__dirname, '../..');
const packageManifest = JSON.parse(
  fs.readFileSync(path.join(repositoryRootPath, 'package.json'), 'utf8'),
) as PackageManifest;

const outputPathForPackageEntry = (
  buildOutputDirectoryPath: string,
  packageEntryPath: string,
) =>
  path.join(
    buildOutputDirectoryPath,
    packageEntryPath.replace(/^dist[\\/]/, ''),
  );

describe('build output', () => {
  test('contains every published package entry file', () => {
    const buildOutputDirectoryPath = fs.mkdtempSync(
      path.join(os.tmpdir(), 'merge-graphql-build-'),
    );

    try {
      execFileSync(
        'npx',
        [
          'tsc',
          '-p',
          'tsconfig.build.json',
          '--outDir',
          buildOutputDirectoryPath,
        ],
        { cwd: repositoryRootPath, stdio: 'inherit' },
      );

      const packageEntryPaths = [
        packageManifest.types,
        packageManifest.main,
        ...(typeof packageManifest.bin === 'string'
          ? [packageManifest.bin]
          : Object.values(packageManifest.bin)),
      ];

      for (const packageEntryPath of packageEntryPaths) {
        expect(
          fs.existsSync(
            outputPathForPackageEntry(
              buildOutputDirectoryPath,
              packageEntryPath,
            ),
          ),
        ).toBe(true);
      }
    } finally {
      fs.rmSync(buildOutputDirectoryPath, { recursive: true, force: true });
    }
  });
});
