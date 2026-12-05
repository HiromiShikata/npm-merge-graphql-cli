import { mergeTypeDefs } from '@graphql-tools/merge';
import { print } from 'graphql';

export const mergeGraphqlDefinitions = (definitions: string[]): string => {
  if (definitions.length === 0) {
    throw new Error('At least one GraphQL definition is required');
  }

  try {
    return `${print(mergeTypeDefs(definitions))}\n`;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`invalid GraphQL definitions: ${message}`);
  }
};
