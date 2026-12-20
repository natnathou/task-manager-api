import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ServeStaticModule } from '@nestjs/serve-static';
import { clientStaticOptions } from './client/client-static.options';
import { LoggerMiddleware } from './common/logger.middleware';
import { configModuleOptions } from './config/config.options';
import { DatabaseModule } from './database/database.module';
import { HealthModule } from './health/health.module';
import { TasksModule } from './tasks/tasks.module';

@Module({
  imports: [
    ConfigModule.forRoot(configModuleOptions),
    ServeStaticModule.forRootAsync({
      inject: [ConfigService],
      useFactory: clientStaticOptions,
    }),
    DatabaseModule,
    TasksModule,
    HealthModule,
  ],
  // Mounted by `setupApp`, not by `configure()`: a `forRoutes('*')` middleware
  // only covers the routes under the global prefix and would skip unknown paths.
  providers: [LoggerMiddleware],
})
export class AppModule {}
