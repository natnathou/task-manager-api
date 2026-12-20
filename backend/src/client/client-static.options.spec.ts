import { ConfigService } from '@nestjs/config';
import { API_PREFIX, HEALTH_PATH } from '../app.setup';
import { ConfigKey } from '../config/config-key.enum';
import { EnvironmentVariables } from '../config/env.validation';
import { clientStaticOptions } from './client-static.options';

const configWith = (clientDistPath: string | undefined) =>
  ({
    get: (key: ConfigKey) =>
      key === ConfigKey.CLIENT_DIST_PATH ? clientDistPath : undefined,
  }) as unknown as ConfigService<EnvironmentVariables, true>;

describe('clientStaticOptions', () => {
  it.each([[undefined], ['']])(
    'serves nothing when CLIENT_DIST_PATH is %p',
    (value) => {
      expect(clientStaticOptions(configWith(value))).toEqual([]);
    },
  );

  it('serves the folder and leaves the API and the health check alone', () => {
    expect(clientStaticOptions(configWith('/app/client'))).toEqual([
      {
        rootPath: '/app/client',
        exclude: [`/${API_PREFIX}`, `/${API_PREFIX}/(.*)`, `/${HEALTH_PATH}`],
      },
    ]);
  });
});
