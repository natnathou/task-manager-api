import { ConfigKey } from './config-key.enum';
import { Environment } from './environment.enum';
import { validate } from './env.validation';

const validEnv = {
  NODE_ENV: 'production',
  HOST: '0.0.0.0',
  PORT: '3000',
  LOG_LEVELS: 'log,warn,error',
  CORS_ORIGIN: 'https://example.com',
  DB_LATENCY_MS: '10',
  CLIENT_DIST_PATH: '/app/client',
};

describe('validate (environment variables)', () => {
  it('accepts a complete environment and converts the values', () => {
    expect(validate(validEnv)).toMatchObject({
      NODE_ENV: Environment.PRODUCTION,
      HOST: '0.0.0.0',
      PORT: 3000,
      LOG_LEVELS: ['log', 'warn', 'error'],
      CORS_ORIGIN: 'https://example.com',
      DB_LATENCY_MS: 10,
      CLIENT_DIST_PATH: '/app/client',
    });
  });

  it('trims spaces around log levels', () => {
    const config = validate({
      ...validEnv,
      LOG_LEVELS: ' log , warn ',
    });

    expect(config[ConfigKey.LOG_LEVELS]).toEqual(['log', 'warn']);
  });

  it('accepts a missing or empty CLIENT_DIST_PATH (client not served)', () => {
    const withoutClient: Record<string, unknown> = { ...validEnv };
    delete withoutClient.CLIENT_DIST_PATH;

    expect(() => validate(withoutClient)).not.toThrow();
    expect(() => validate({ ...validEnv, CLIENT_DIST_PATH: '' })).not.toThrow();
  });

  it('accepts a missing or empty CORS_ORIGIN (CORS disabled)', () => {
    const withoutCors: Record<string, unknown> = { ...validEnv };
    delete withoutCors.CORS_ORIGIN;

    expect(() => validate(withoutCors)).not.toThrow();
    expect(() => validate({ ...validEnv, CORS_ORIGIN: '' })).not.toThrow();
  });

  it.each(['NODE_ENV', 'HOST', 'PORT', 'LOG_LEVELS', 'DB_LATENCY_MS'])(
    'rejects a missing %s',
    (key) => {
      const env: Record<string, unknown> = { ...validEnv };
      delete env[key];

      expect(() => validate(env)).toThrow(key);
    },
  );

  it.each([
    ['a non-numeric PORT', { PORT: 'abc' }],
    ['a PORT out of range', { PORT: '70000' }],
    ['an unknown NODE_ENV', { NODE_ENV: 'staging' }],
    ['an empty HOST', { HOST: '' }],
    ['a negative DB_LATENCY_MS', { DB_LATENCY_MS: '-1' }],
    ['an empty DB_LATENCY_MS', { DB_LATENCY_MS: '' }],
    ['an empty PORT', { PORT: '' }],
    ['an unknown log level', { LOG_LEVELS: 'log,shout' }],
    ['an empty LOG_LEVELS', { LOG_LEVELS: '' }],
  ])('rejects %s', (_label, override) => {
    expect(() => validate({ ...validEnv, ...override })).toThrow();
  });
});
