import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { LoggerMiddleware } from './common/logger.middleware';
import { configModuleOptions } from './config/config.options';
import { DatabaseModule } from './database/database.module';
import { HealthModule } from './health/health.module';
import { TasksModule } from './tasks/tasks.module';

@Module({
  imports: [
    ConfigModule.forRoot(configModuleOptions),
    DatabaseModule,
    TasksModule,
    HealthModule,
  ],
  // Mounted by `setupApp`, not by `configure()`: a `forRoutes('*')` middleware
  // only covers the routes under the global prefix and would skip unknown paths.
  providers: [LoggerMiddleware],
})
export class AppModule {}
