import { ConfigModule } from '@nestjs/config';
import { types } from 'node:util';
import { Test } from '@nestjs/testing';
import { configModuleOptions } from '../src/config/config.options';
import { DatabaseService } from '../src/database/database.service';
import { DuplicateTaskTitleError } from '../src/tasks/errors/duplicate-task-title.error';
import { TasksRepository } from '../src/tasks/tasks.repository';
import { TasksService } from '../src/tasks/tasks.service';

describe('Tasks (integration: service + repository + database)', () => {
  let service: TasksService;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ConfigModule.forRoot(configModuleOptions)],
      providers: [TasksService, TasksRepository, DatabaseService],
    }).compile();
    service = moduleRef.get(TasksService);
  });

  it('starts empty', async () => {
    await expect(service.findAll()).resolves.toEqual([]);
  });

  it('stores a created task and returns it in the list', async () => {
    const created = await service.create({ title: 'Write tests' });

    await expect(service.findAll()).resolves.toEqual([created]);
    const [stored] = await service.findAll();
    // Not `instanceof Date`: the copy made by the database comes from another
    // realm under Jest, so only a cross-realm check is reliable here.
    expect(types.isDate(stored.createdAt)).toBe(true);
  });

  it('keeps tasks in creation order', async () => {
    await service.create({ title: 'First' });
    await service.create({ title: 'Second' });

    const tasks = await service.findAll();

    expect(tasks.map((task) => task.title)).toEqual(['First', 'Second']);
  });

  it.each([
    ['different case', 'write TESTS'],
    ['surrounding spaces', '  Write tests  '],
  ])('rejects a duplicate title (%s)', async (_label, title) => {
    await service.create({ title: 'Write tests' });

    await expect(service.create({ title })).rejects.toBeInstanceOf(
      DuplicateTaskTitleError,
    );
  });

  it('stores only one task when the same title is created concurrently', async () => {
    const results = await Promise.allSettled([
      service.create({ title: 'Write tests' }),
      service.create({ title: 'Write tests' }),
    ]);

    expect(results.map((result) => result.status).sort()).toEqual([
      'fulfilled',
      'rejected',
    ]);
    await expect(service.findAll()).resolves.toHaveLength(1);
  });

  it('rejects a second task with the same title and stores nothing more', async () => {
    await service.create({ title: 'Write tests' });

    await expect(
      service.create({ title: 'write tests' }),
    ).rejects.toBeInstanceOf(DuplicateTaskTitleError);
    await expect(service.findAll()).resolves.toHaveLength(1);
  });
});
