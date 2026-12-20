import { INestApplication, ValidationPipe } from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';
import { LoggerMiddleware } from './common/logger.middleware';

/** Prefix of every API route, so the client's pages can live on the other paths. */
export const API_PREFIX = 'api';

/** Path of the health check, kept outside the API prefix. */
export const HEALTH_PATH = 'health';

/** Global setup shared by main.ts and the e2e tests. */
export function setupApp(app: INestApplication): void {
  // `GET /health` stays at the root: it is the public URL probed by the load
  // balancer, monitoring and the assignment, and is not part of the client API.
  app.setGlobalPrefix(API_PREFIX, { exclude: [HEALTH_PATH] });
  // Logs every request, including unknown paths and static files.
  const logger = app.get(LoggerMiddleware);
  app.use((req: Request, res: Response, next: NextFunction) =>
    logger.use(req, res, next),
  );
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
}
