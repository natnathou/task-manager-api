import { ConfigModule, ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { ConfigKey } from '../src/config/config-key.enum';
import { EnvironmentVariables, validate } from '../src/config/env.validation';

const loadConfig = async (envFilePath: string) => {
  const moduleRef = await Test.createTestingModule({
    imports: [ConfigModule.forRoot({ envFilePath, validate })],
  }).compile();
  return moduleRef.get<ConfigService<EnvironmentVariables, true>>(
    ConfigService,
  );
};

// NODE_ENV is already set by Jest ("test") and wins over the file, so these
// tests check everything else the committed env files provide.
describe('Environment files (integration: ConfigModule + files + validation)', () => {
  // ConfigModule copies the variables it loads into process.env, and a variable
  // that is already set wins over the next file. Isolate each test.
  const originalEnv = process.env;
  beforeEach(() => {
    process.env = { ...originalEnv };
    // A developer or CI may export these; they would win over the env files.
    for (const key of Object.values(ConfigKey)) {
      if (key !== ConfigKey.NODE_ENV) delete process.env[key];
    }
  });
  afterEach(() => {
    process.env = originalEnv;
  });

  it('.env.development binds to localhost and allows the Vite origin', async () => {
    const config = await loadConfig('.env.development');

    expect(config.get(ConfigKey.HOST, { infer: true })).toBe('localhost');
    expect(config.get(ConfigKey.PORT, { infer: true })).toBe(3000);
    expect(config.get(ConfigKey.CORS_ORIGIN, { infer: true })).toBe(
      'http://localhost:5173',
    );
    expect(config.get(ConfigKey.LOG_LEVELS, { infer: true })).toContain(
      'debug',
    );
  });

  it('.env.production.example (the production template) binds to all interfaces, with quieter logs and no CORS', async () => {
    const config = await loadConfig('.env.production.example');

    expect(config.get(ConfigKey.HOST, { infer: true })).toBe('0.0.0.0');
    expect(config.get(ConfigKey.PORT, { infer: true })).toBe(3000);
    expect(config.get(ConfigKey.CORS_ORIGIN, { infer: true })).toBeFalsy();
    expect(config.get(ConfigKey.LOG_LEVELS, { infer: true })).not.toContain(
      'debug',
    );
  });

  it('refuses to start when a required variable is missing', async () => {
    await expect(loadConfig('.env.does-not-exist')).rejects.toThrow('HOST');
  });
});
