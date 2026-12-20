import { getEnvFilePaths } from './config.options';

describe('getEnvFilePaths', () => {
  it('uses only .env.production in production, with no development fallback', () => {
    expect(getEnvFilePaths('production')).toEqual(['.env.production']);
  });

  it('uses only .env.development in development', () => {
    expect(getEnvFilePaths('development')).toEqual(['.env.development']);
  });

  it('falls back to .env.development for tests, which have no file of their own', () => {
    expect(getEnvFilePaths('test')).toEqual(['.env.test', '.env.development']);
  });
});
