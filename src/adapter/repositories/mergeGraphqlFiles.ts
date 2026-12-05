import fs from 'node:fs';
import { mergeGraphqlDefinitions } from '../../domain/usecases/mergeGraphqlDefinitions';

export const mergeGraphqlFiles = (params: {
  inputPaths: string[];
  outputPath?: string;
}): string => {
  const definitions = params.inputPaths.map((inputPath) => {
    try {
      return fs.readFileSync(inputPath, 'utf8');
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`Unable to read input file ${inputPath}: ${message}`);
    }
  });
  const mergedDefinition = mergeGraphqlDefinitions(definitions);

  if (params.outputPath !== undefined) {
    fs.writeFileSync(params.outputPath, mergedDefinition, 'utf8');
  }

  return mergedDefinition;
};
