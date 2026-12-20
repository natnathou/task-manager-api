import { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import * as request from 'supertest';
import { setupApp } from '../src/app.setup';
import { ConfigKey } from '../src/config/config-key.enum';

describe('Client served by the API (e2e)', () => {
  let app: INestApplication;
  let clientDir: string;

  beforeAll(async () => {
    clientDir = mkdtempSync(join(tmpdir(), 'client-dist-'));
    writeFileSync(join(clientDir, 'index.html'), '<title>Tasks</title>');
    writeFileSync(join(clientDir, 'app.js'), 'console.log("app")');
    process.env[ConfigKey.CLIENT_DIST_PATH] = clientDir;

    // ConfigModule reads the environment when AppModule is imported, so the
    // module must be loaded after the variable is set. The app is created with
    // NestFactory, as in main.ts: ServeStaticModule needs the real HTTP adapter,
    // which Test.createTestingModule only provides after compile().
    const { AppModule } = await import('../src/app.module');
    app = await NestFactory.create(AppModule, { logger: false });
    setupApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    delete process.env[ConfigKey.CLIENT_DIST_PATH];
    rmSync(clientDir, { recursive: true, force: true });
  });

  it('serves the client page at the root', async () => {
    const { text } = await request(app.getHttpServer()).get('/').expect(200);

    expect(text).toContain('<title>Tasks</title>');
  });

  it('serves the client files', async () => {
    await request(app.getHttpServer()).get('/app.js').expect(200);
  });

  it('keeps the API answering JSON, including its unknown paths', async () => {
    await request(app.getHttpServer()).get('/api/tasks').expect(200, []);

    const { body } = await request(app.getHttpServer())
      .get('/api/unknown')
      .expect(404);
    expect(body.statusCode).toBe(404);

    // The bare prefix too, not the client's index.html.
    await request(app.getHttpServer()).get('/api').expect(404);
  });

  it('keeps GET /health at the root', async () => {
    const { body } = await request(app.getHttpServer())
      .get('/health')
      .expect(200);

    expect(body.status).toBe('ok');
  });
});
