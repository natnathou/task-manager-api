import { ConfigModuleOptions } from '@nestjs/config';
import { Environment } from './environment.enum';
import { validate } from './env.validation';

/**
 * Env files to load, first one wins. Variables already set in the process
 * always win over files.
 * - production: only `.env.production` (never committed). There is no
 *   fallback, so a missing file cannot silently apply development values; the
 *   deployment provides the variables and validation fails if any is missing.
 * - anything else: `.env.<NODE_ENV>` then `.env.development`, which also
 *   serves tests (NODE_ENV=test has no file of its own).
 */
export function getEnvFilePaths(environment: string): string[] {
  const files = [`.env.${environment}`];
  if (
    environment !== Environment.PRODUCTION &&
    environment !== Environment.DEVELOPMENT
  ) {
    files.push('.env.development');
  }
  return files;
}

/** Shared by AppModule and the integration tests. */
export const configModuleOptions: ConfigModuleOptions = {
  isGlobal: true,
  envFilePath: getEnvFilePaths(process.env.NODE_ENV ?? Environment.DEVELOPMENT),
  validate,
};
