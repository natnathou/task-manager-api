import { ConflictException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DuplicateTaskTitleError } from './errors/duplicate-task-title.error';
import { TasksController } from './tasks.controller';
import { TasksService } from './tasks.service';

describe('TasksController error mapping', () => {
  let controller: TasksController;
  let service: { create: jest.Mock };

  beforeEach(async () => {
    service = { create: jest.fn() };
    const moduleRef = await Test.createTestingModule({
      controllers: [TasksController],
      providers: [{ provide: TasksService, useValue: service }],
    }).compile();
    controller = moduleRef.get(TasksController);
  });

  it('turns a DuplicateTaskTitleError into a 409', async () => {
    service.create.mockRejectedValue(
      new DuplicateTaskTitleError('Write tests'),
    );

    await expect(
      controller.create({ title: 'Write tests' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('lets unknown errors propagate untouched (Nest answers 500)', async () => {
    const failure = new Error('database is down');
    service.create.mockRejectedValue(failure);

    await expect(controller.create({ title: 'Write tests' })).rejects.toBe(
      failure,
    );
  });
});
