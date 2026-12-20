import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { setupApp } from '../src/app.setup';
import { HealthStatus } from '../src/health/health-status.enum';

describe('Health (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    setupApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('is not served under the /api prefix', async () => {
    await request(app.getHttpServer()).get('/api/health').expect(404);
  });

  it('GET /health returns 200 with status ok and a numeric uptime', async () => {
    const { body } = await request(app.getHttpServer())
      .get('/health')
      .expect(200);

    expect(Object.keys(body).sort()).toEqual(['status', 'uptime']);
    expect(body.status).toBe(HealthStatus.OK);
    expect(body.uptime).toEqual(expect.any(Number));
  });
});
