import fs from 'node:fs';
import path from 'node:path';

const isVersionAtLeast = (version: string, minimum: number[]): boolean => {
  const actual = version.split('.').map(Number);
  return (
    actual[0] > minimum[0] ||
    (actual[0] === minimum[0] &&
      (actual[1] > minimum[1] ||
        (actual[1] === minimum[1] && actual[2] >= minimum[2])))
  );
};

const compareVersions = (left: string, right: number[]): number => {
  const actual = left.split('.').map(Number);
  for (let index = 0; index < 3; index += 1) {
    if (actual[index] !== right[index]) {
      return actual[index] > right[index] ? 1 : -1;
    }
  }
  return 0;
};

const isVersionAtMost = (version: string, maximum: number[]): boolean =>
  compareVersions(version, maximum) <= 0;

const isVersionInRange = (
  version: string,
  minimum: number[],
  maximumExclusive: number[],
): boolean =>
  isVersionAtLeast(version, minimum) &&
  compareVersions(version, maximumExclusive) < 0;

describe('dependency security', () => {
  it('keeps every transitive handlebars copy at or above the version fixing GHSA-8r5x-fm3f-whwj / GHSA-xw65-4hp5-5hc7 (JavaScript injection vulnerabilities), or leaves handlebars out of the tree entirely', () => {
    const lockFileContent = fs.readFileSync(
      path.join(__dirname, 'package-lock.json'),
      'utf8',
    );
    const parsed = JSON.parse(lockFileContent);
    const handlebarsCopies = Object.keys(parsed.packages)
      .filter((lockfilePath) =>
        lockfilePath.endsWith('node_modules/handlebars'),
      )
      .map((lockfilePath) => parsed.packages[lockfilePath].version as string);

    expect(
      handlebarsCopies.every((version) =>
        isVersionAtLeast(version, [4, 7, 10]),
      ),
    ).toEqual(true);
  });

  it('pins the handlebars override in package.json at or above the version fixing GHSA-8r5x-fm3f-whwj / GHSA-xw65-4hp5-5hc7', () => {
    const packageJsonContent = fs.readFileSync(
      path.join(__dirname, 'package.json'),
      'utf8',
    );
    const parsed = JSON.parse(packageJsonContent);
    const handlebarsOverrideVersion: string | undefined =
      parsed.overrides?.handlebars;

    expect(typeof handlebarsOverrideVersion).toEqual('string');
    expect(
      isVersionAtLeast(handlebarsOverrideVersion as string, [4, 7, 10]),
    ).toEqual(true);
  });

  it('keeps the bundled npm ip-address dependency at or above the version fixing GHSA-mwp4-54f8-5fhr (SSRF via octal octet parsing)', () => {
    const lockFileContent = fs.readFileSync(
      path.join(__dirname, 'package-lock.json'),
      'utf8',
    );
    const parsed = JSON.parse(lockFileContent);
    const ipAddressVersion: string =
      parsed.packages['node_modules/npm/node_modules/ip-address'].version;

    expect(isVersionAtLeast(ipAddressVersion, [10, 3, 1])).toEqual(true);
  });

  it('keeps the top-level undici dependency at or above the version fixing GHSA-w293-vg96-wgc3 (TLS certificate validation bypass in BalancedPool)', () => {
    const lockFileContent = fs.readFileSync(
      path.join(__dirname, 'package-lock.json'),
      'utf8',
    );
    const parsed = JSON.parse(lockFileContent);
    const undiciVersion: string =
      parsed.packages['node_modules/undici'].version;

    expect(isVersionAtLeast(undiciVersion, [7, 29, 1])).toEqual(true);
  });

  it('pins the npm override in package.json at or above the version bundling the patched ip-address and undici', () => {
    const packageJsonContent = fs.readFileSync(
      path.join(__dirname, 'package.json'),
      'utf8',
    );
    const parsed = JSON.parse(packageJsonContent);
    const npmOverrideVersion: string | undefined = parsed.overrides?.npm;

    expect(typeof npmOverrideVersion).toEqual('string');
    expect(isVersionAtLeast(npmOverrideVersion as string, [11, 21, 0])).toEqual(
      true,
    );
  });

  it('declares node-version 26 or later for the actions/setup-node step in the format workflow', () => {
    const workflowContent = fs.readFileSync(
      path.join(__dirname, '.github/workflows/format.yml'),
      'utf8',
    );
    const setupNodeMatch = workflowContent.match(
      /uses: actions\/setup-node@[^\n]*\n\s+with:\n\s+node-version:\s*['"]?(\d+(?:\.\d+){0,2})/,
    );
    const declaredNodeVersion = setupNodeMatch?.[1] ?? '';
    const normalizedNodeVersion = [...declaredNodeVersion.split('.'), '0', '0']
      .slice(0, 3)
      .join('.');

    expect(isVersionAtLeast(normalizedNodeVersion, [26, 0, 0])).toEqual(true);
  });
});

type MinimumVersionCase = {
  packageName: string;
  location: 'package.json devDependencies' | 'package-lock.json resolved';
  minimum: number[];
};

const exactVersionPattern = /^\d+\.\d+\.\d+$/;

const readDeclaredVersion = (testCase: MinimumVersionCase): string => {
  const parsed = JSON.parse(
    fs.readFileSync(
      path.join(
        __dirname,
        testCase.location === 'package.json devDependencies'
          ? 'package.json'
          : 'package-lock.json',
      ),
      'utf8',
    ),
  );
  return testCase.location === 'package.json devDependencies'
    ? parsed.devDependencies[testCase.packageName]
    : parsed.packages[`node_modules/${testCase.packageName}`].version;
};

describe('dependency refresh', () => {
  it('declares @swc/core as an exact version in package.json and resolves every refreshed dependency at or above its target version in package-lock.json', () => {
    const cases: MinimumVersionCase[] = [
      {
        packageName: '@swc/core',
        location: 'package.json devDependencies',
        minimum: [1, 16, 18],
      },
      {
        packageName: '@swc/core',
        location: 'package-lock.json resolved',
        minimum: [1, 16, 18],
      },
      {
        packageName: 'conventional-changelog-conventionalcommits',
        location: 'package-lock.json resolved',
        minimum: [10, 4, 1],
      },
      {
        packageName: 'dotenv',
        location: 'package-lock.json resolved',
        minimum: [18, 0, 7],
      },
    ];

    const actual = cases.map((testCase) => {
      const version = readDeclaredVersion(testCase);
      return {
        packageName: testCase.packageName,
        location: testCase.location,
        meetsMinimum:
          exactVersionPattern.test(version) &&
          isVersionAtLeast(version, testCase.minimum),
      };
    });
    const expected = cases.map((testCase) => ({
      packageName: testCase.packageName,
      location: testCase.location,
      meetsMinimum: true,
    }));

    expect(actual).toEqual(expected);
  });

  it('resolves every brace-expansion copy in package-lock.json at or above the patched release for its major version', () => {
    const minimumByMajor: Record<number, number[] | undefined> = {
      1: [1, 1, 20],
      2: [2, 1, 6],
      5: [5, 0, 11],
    };

    const parsed = JSON.parse(
      fs.readFileSync(path.join(__dirname, 'package-lock.json'), 'utf8'),
    );
    const braceExpansionEntries = Object.keys(parsed.packages)
      .filter((lockfilePath) =>
        lockfilePath.endsWith('node_modules/brace-expansion'),
      )
      .map((lockfilePath) => {
        const version: string = parsed.packages[lockfilePath].version;
        const major = Number(version.split('.')[0]);
        const minimum = minimumByMajor[major];
        return {
          key: lockfilePath,
          version,
          meetsMinimum:
            minimum !== undefined && isVersionAtLeast(version, minimum),
        };
      });

    expect(braceExpansionEntries.length).toBeGreaterThan(0);
    expect(braceExpansionEntries).toEqual(
      braceExpansionEntries.map((entry) => ({ ...entry, meetsMinimum: true })),
    );
  });
});

describe('undici and npm security patch', () => {
  it('resolves every undici copy in package-lock.json at or above the patched release for its major version', () => {
    const parsed = JSON.parse(
      fs.readFileSync(path.join(__dirname, 'package-lock.json'), 'utf8'),
    );
    const patchedMinimumByMajor: Record<number, number[]> = {
      6: [6, 29, 1],
      7: [7, 30, 1],
    };
    const undiciEntries = Object.keys(parsed.packages)
      .filter((lockfilePath) => lockfilePath.endsWith('node_modules/undici'))
      .map((lockfilePath) => {
        const version: string = parsed.packages[lockfilePath].version;
        const major = Number(version.split('.')[0]);
        const minimum = patchedMinimumByMajor[major] ?? [7, 30, 1];
        return {
          lockfilePath,
          version,
          patched: isVersionAtLeast(version, minimum),
        };
      });

    expect(undiciEntries.length).toBeGreaterThan(0);
    expect(undiciEntries).toEqual(
      undiciEntries.map((entry) => ({ ...entry, patched: true })),
    );
  });

  it('pins the npm override in package.json at or above 11.21.2, the first npm release bundling the patched undici 6.29.1', () => {
    const packageJsonContent = fs.readFileSync(
      path.join(__dirname, 'package.json'),
      'utf8',
    );
    const parsed = JSON.parse(packageJsonContent);
    const npmOverrideVersion: string | undefined = parsed.overrides?.npm;

    expect(typeof npmOverrideVersion).toEqual('string');
    expect(isVersionAtLeast(npmOverrideVersion as string, [11, 21, 2])).toEqual(
      true,
    );
  });
});

describe('minimatch and glob advisories', () => {
  it('contains no vulnerable non-npm minimatch copies', () => {
    const parsed = JSON.parse(
      fs.readFileSync(path.join(__dirname, 'package-lock.json'), 'utf8'),
    );
    const vulnerableEntries = Object.keys(parsed.packages)
      .filter(
        (lockfilePath) =>
          lockfilePath.endsWith('node_modules/minimatch') &&
          !lockfilePath.startsWith('node_modules/npm/'),
      )
      .filter((lockfilePath) =>
        isVersionInRange(
          parsed.packages[lockfilePath].version,
          [7, 0, 0],
          [11, 0, 1],
        ),
      )
      .map((lockfilePath) => ({
        key: lockfilePath,
        version: parsed.packages[lockfilePath].version,
      }));

    expect(vulnerableEntries).toEqual([]);
  });

  it('resolves no minimatch copy in package-lock.json in 11.0.8 through 11.0.9, the range affected by GHSA-3924-r96c-gp9w', () => {
    const parsed = JSON.parse(
      fs.readFileSync(path.join(__dirname, 'package-lock.json'), 'utf8'),
    );
    const vulnerableEntries = Object.keys(parsed.packages)
      .filter((lockfilePath) => lockfilePath.endsWith('node_modules/minimatch'))
      .filter((lockfilePath) =>
        isVersionInRange(
          parsed.packages[lockfilePath].version,
          [11, 0, 8],
          [11, 0, 10],
        ),
      )
      .map((lockfilePath) => ({
        key: lockfilePath,
        version: parsed.packages[lockfilePath].version,
      }));

    expect(vulnerableEntries).toEqual([]);
  });

  it('contains no vulnerable non-npm glob copies', () => {
    const parsed = JSON.parse(
      fs.readFileSync(path.join(__dirname, 'package-lock.json'), 'utf8'),
    );
    const vulnerableEntries = Object.keys(parsed.packages)
      .filter(
        (lockfilePath) =>
          lockfilePath.endsWith('node_modules/glob') &&
          !lockfilePath.startsWith('node_modules/npm/'),
      )
      .filter((lockfilePath) => {
        const version = parsed.packages[lockfilePath].version;
        return (
          isVersionAtLeast(version, [9, 0, 0]) &&
          isVersionAtMost(version, [14, 0, 1])
        );
      })
      .map((lockfilePath) => ({
        key: lockfilePath,
        version: parsed.packages[lockfilePath].version,
      }));

    expect(vulnerableEntries).toEqual([]);
  });
});

describe('cross-spawn security patch', () => {
  it('resolves every cross-spawn copy in package-lock.json at or above 7.1.1, the release fixing GHSA-w3gc-668g-rf8f (Windows command injection)', () => {
    const parsed = JSON.parse(
      fs.readFileSync(path.join(__dirname, 'package-lock.json'), 'utf8'),
    );
    const crossSpawnEntries = Object.keys(parsed.packages)
      .filter((lockfilePath) =>
        lockfilePath.endsWith('node_modules/cross-spawn'),
      )
      .map((lockfilePath) => {
        const version: string = parsed.packages[lockfilePath].version;
        return {
          lockfilePath,
          version,
          patched: isVersionAtLeast(version, [7, 1, 1]),
        };
      });

    expect(crossSpawnEntries.length).toBeGreaterThan(0);
    expect(crossSpawnEntries).toEqual(
      crossSpawnEntries.map((entry) => ({ ...entry, patched: true })),
    );
  });
});

describe('semver advisory', () => {
  it('resolves every non-npm semver copy in package-lock.json to a patched release for its major line (5.7.3, 6.3.2, or 7.8.6), fixing GHSA-rfgr-cjwv-66j6', () => {
    const parsed = JSON.parse(
      fs.readFileSync(path.join(__dirname, 'package-lock.json'), 'utf8'),
    );
    const patchedMinimumByMajor: Record<string, number[]> = {
      '5': [5, 7, 3],
      '6': [6, 3, 2],
      '7': [7, 8, 6],
    };
    const semverEntries = Object.keys(parsed.packages)
      .filter(
        (lockfilePath) =>
          lockfilePath.endsWith('node_modules/semver') &&
          !lockfilePath.startsWith('node_modules/npm/'),
      )
      .map((lockfilePath) => {
        const version: string = parsed.packages[lockfilePath].version;
        const major = version.split('.')[0];
        const minimum = patchedMinimumByMajor[major];
        return {
          lockfilePath,
          version,
          patched: minimum === undefined || isVersionAtLeast(version, minimum),
        };
      });

    expect(semverEntries.length).toBeGreaterThan(0);
    expect(semverEntries.filter((entry) => !entry.patched)).toEqual([]);
  });
});
