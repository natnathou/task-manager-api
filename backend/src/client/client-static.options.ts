import { ConfigService } from '@nestjs/config';
import { ServeStaticModuleOptions } from '@nestjs/serve-static';
import { API_PREFIX, HEALTH_PATH } from '../app.setup';
import { ConfigKey } from '../config/config-key.enum';
import { EnvironmentVariables } from '../config/env.validation';

/**
 * Serves the built client from the API, so one process and one port are enough
 * in production. Disabled when CLIENT_DIST_PATH is empty (in development Vite
 * serves the client). The API and the health check are excluded: their unknown
 * paths must stay JSON 404s instead of falling back to the client's index.html.
 */
export function clientStaticOptions(
  config: ConfigService<EnvironmentVariables, true>,
): ServeStaticModuleOptions[] {
  const rootPath = config.get(ConfigKey.CLIENT_DIST_PATH, { infer: true });
  if (!rootPath) return [];

  return [
    {
      rootPath,
      exclude: [`/${API_PREFIX}`, `/${API_PREFIX}/(.*)`, `/${HEALTH_PATH}`],
    },
  ];
}
