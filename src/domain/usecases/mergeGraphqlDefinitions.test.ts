import { mergeGraphqlDefinitions } from './mergeGraphqlDefinitions';

const collapseWhitespace = (sdl: string) => sdl.replace(/\s+/g, ' ').trim();

describe('mergeGraphqlDefinitions', () => {
  test.each([
    {
      name: 'merges fields from same-named types in first-seen order',
      definitions: ['type Query { a: String }', 'type Query { b: Int }'],
      expected: 'type Query { a: String b: Int }',
    },
    {
      name: 'merges an extension into its base type',
      definitions: ['extend type Query { b: Int }', 'type Query { a: String }'],
      expected: 'type Query { b: Int a: String }',
    },
    {
      name: 'allows identical duplicate fields',
      definitions: ['type Query { a: String }', 'type Query { a: String }'],
      expected: 'type Query { a: String }',
    },
  ])('$name', ({ definitions, expected }) => {
    const result = mergeGraphqlDefinitions(definitions);

    expect(collapseWhitespace(result)).toContain(expected);
    expect(result.endsWith('\n')).toBe(true);
  });

  test('preserves the first-seen order of types', () => {
    const result = mergeGraphqlDefinitions([
      'type Query { query: String } type User { name: String }',
      'type Query { search: String } type Account { id: ID }',
    ]);

    const normalized = collapseWhitespace(result);
    expect(normalized.indexOf('type Query')).toBeLessThan(
      normalized.indexOf('type User'),
    );
    expect(normalized.indexOf('type User')).toBeLessThan(
      normalized.indexOf('type Account'),
    );
  });

  test.each([
    {
      name: 'rejects conflicting field types',
      definitions: [
        'type Query { value: String }',
        'type Query { value: Int }',
      ],
      message: 'value',
    },
    {
      name: 'rejects invalid SDL',
      definitions: ['type Query {'],
      message: 'invalid',
    },
  ])('$name', ({ definitions, message }) => {
    expect(() => mergeGraphqlDefinitions(definitions)).toThrow(message);
  });

  test('rejects an empty definitions array with the required message', () => {
    expect(() => mergeGraphqlDefinitions([])).toThrow(/at least one/i);
  });
});
