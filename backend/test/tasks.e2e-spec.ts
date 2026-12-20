import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { setupApp } from '../src/app.setup';

describe('Tasks (e2e)', () => {
  let app: INestApplication;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    setupApp(app);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  const createTask = (body: unknown) =>
    request(app.getHttpServer())
      .post('/api/tasks')
      .send(body as object);

  it('does not serve the tasks routes outside the /api prefix', async () => {
    await request(app.getHttpServer()).get('/tasks').expect(404);
  });

  describe('GET /api/tasks', () => {
    it('returns 200 with an empty array when there are no tasks', async () => {
      await request(app.getHttpServer()).get('/api/tasks').expect(200, []);
    });

    it('lists created tasks in the response DTO shape', async () => {
      await createTask({ title: 'Write tests' }).expect(201);

      const { body } = await request(app.getHttpServer())
        .get('/api/tasks')
        .expect(200);

      expect(body).toHaveLength(1);
      expect(Object.keys(body[0]).sort()).toEqual(['createdAt', 'id', 'title']);
      expect(body[0].title).toBe('Write tests');
      expect(new Date(body[0].createdAt).toISOString()).toBe(body[0].createdAt);
    });
  });

  describe('POST /api/tasks', () => {
    it('returns 201 with the created task in the response DTO shape', async () => {
      const { body } = await createTask({ title: '  Write tests  ' }).expect(
        201,
      );

      expect(Object.keys(body).sort()).toEqual(['createdAt', 'id', 'title']);
      expect(body.title).toBe('Write tests');
      expect(new Date(body.createdAt).toISOString()).toBe(body.createdAt);
      expect(body.id).toEqual(expect.any(String));
    });

    // The full matrix of invalid titles is covered once, in create-task.dto.spec.
    it('returns 400 when the title is invalid', async () => {
      await createTask({ title: '   ' }).expect(400);
    });

    it('returns 400 on an unknown field', async () => {
      await createTask({ title: 'Write tests', extra: true }).expect(400);
    });

    it('returns 409 when the title already exists', async () => {
      await createTask({ title: 'Write tests' }).expect(201);

      await createTask({ title: 'WRITE TESTS' }).expect(409);
    });

    it('does not store a rejected task', async () => {
      await createTask({ title: '' }).expect(400);

      await request(app.getHttpServer()).get('/api/tasks').expect(200, []);
    });
  });
});
