import { INestApplication, Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { setupApp } from '../src/app.setup';

describe('Request logging (e2e)', () => {
  let app: INestApplication;
  let logSpy: jest.SpyInstance;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    setupApp(app);
    await app.init();
  });

  beforeEach(() => {
    logSpy = jest.spyOn(Logger.prototype, 'log').mockImplementation();
  });

  afterEach(() => {
    logSpy.mockRestore();
  });

  afterAll(async () => {
    await app.close();
  });

  it.each([
    ['/health', 200],
    ['/api/tasks', 200],
    ['/tasks', 404],
    ['/unknown/path', 404],
  ])('logs GET %s with its status %i', async (path, status) => {
    await request(app.getHttpServer()).get(path).expect(status);

    expect(logSpy).toHaveBeenCalledWith(
      expect.stringMatching(new RegExp(`^GET ${path} ${status} \\d+ms$`)),
    );
  });
});
