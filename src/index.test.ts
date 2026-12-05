import {
  hello,
  mergeGraphqlDefinitions,
  mergeGraphqlFiles,
  runCli,
} from './index';

describe('index', () => {
  test('hello', async () => {
    const res = hello('test');
    expect(res).toEqual('hello test');
  });

  test.each([
    {
      name: 'mergeGraphqlDefinitions',
      exportedFunction: mergeGraphqlDefinitions,
    },
    { name: 'mergeGraphqlFiles', exportedFunction: mergeGraphqlFiles },
    { name: 'runCli', exportedFunction: runCli },
  ])('exports $name', ({ exportedFunction }) => {
    expect(exportedFunction).toEqual(expect.any(Function));
  });
});
