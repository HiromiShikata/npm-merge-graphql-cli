import { mergeGraphqlFiles } from '../repositories/mergeGraphqlFiles';

type CliIo = {
  stdout: (text: string) => void;
  stderr: (text: string) => void;
};

export const runCli = (args: string[], io: CliIo): number => {
  const inputPaths: string[] = [];
  let outputPath: string | undefined;

  try {
    for (
      let argumentIndex = 0;
      argumentIndex < args.length;
      argumentIndex += 1
    ) {
      const argument = args[argumentIndex];
      if (argument === '--input' || argument === '-i') {
        const inputPath = args[argumentIndex + 1];
        if (inputPath === undefined || inputPath.startsWith('-')) {
          throw new Error('Input option requires a path');
        }
        inputPaths.push(inputPath);
        argumentIndex += 1;
      } else if (argument === '--output' || argument === '-o') {
        const requestedOutputPath = args[argumentIndex + 1];
        if (
          requestedOutputPath === undefined ||
          requestedOutputPath.startsWith('-')
        ) {
          throw new Error('Output option requires a path');
        }
        outputPath = requestedOutputPath;
        argumentIndex += 1;
      } else {
        throw new Error(`Unknown option: ${argument}`);
      }
    }

    if (inputPaths.length === 0) {
      throw new Error('At least one input path is required');
    }

    const mergedDefinition = mergeGraphqlFiles({ inputPaths, outputPath });
    if (outputPath === undefined) {
      io.stdout(mergedDefinition);
    }
    return 0;
  } catch (error) {
    io.stderr(`${error instanceof Error ? error.message : String(error)}\n`);
    return 1;
  }
};
