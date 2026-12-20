import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { setupApp } from './app.setup';
import { ConfigKey } from './config/config-key.enum';
import { EnvironmentVariables } from './config/env.validation';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const config =
    app.get<ConfigService<EnvironmentVariables, true>>(ConfigService);

  app.useLogger(config.get(ConfigKey.LOG_LEVELS, { infer: true }));
  const corsOrigin = config.get(ConfigKey.CORS_ORIGIN, { infer: true });
  if (corsOrigin) {
    app.enableCors({ origin: corsOrigin });
  }
  setupApp(app);

  await app.listen(
    config.get(ConfigKey.PORT, { infer: true }),
    config.get(ConfigKey.HOST, { infer: true }),
  );
}
bootstrap();
