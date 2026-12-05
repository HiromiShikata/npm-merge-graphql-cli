import dotenv from 'dotenv';
import { runCli } from './adapter/entry-points/runCli';
import { mergeGraphqlFiles } from './adapter/repositories/mergeGraphqlFiles';
import { mergeGraphqlDefinitions } from './domain/usecases/mergeGraphqlDefinitions';

dotenv.config();
export const hello = (name: string) => `hello ${name}`;
export { mergeGraphqlDefinitions, mergeGraphqlFiles, runCli };
