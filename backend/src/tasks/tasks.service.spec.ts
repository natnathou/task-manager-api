import { Test } from '@nestjs/testing';
import { Task } from './entities/task.entity';
import { DuplicateTaskTitleError } from './errors/duplicate-task-title.error';
import { TasksRepository } from './tasks.repository';
import { TasksService } from './tasks.service';

const buildTask = (overrides: Partial<Task> = {}): Task => ({
  id: 'id-1',
  title: 'Write tests',
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  ...overrides,
});

describe('TasksService', () => {
  let service: TasksService;
  let repository: { findAll: jest.Mock; createIfTitleAbsent: jest.Mock };

  beforeEach(async () => {
    repository = {
      findAll: jest.fn().mockResolvedValue([]),
      createIfTitleAbsent: jest
        .fn()
        .mockImplementation((task: Task) => Promise.resolve(task)),
    };
    const moduleRef = await Test.createTestingModule({
      providers: [
        TasksService,
        { provide: TasksRepository, useValue: repository },
      ],
    }).compile();
    service = moduleRef.get(TasksService);
  });

  describe('findAll', () => {
    it('returns what the repository holds', async () => {
      const tasks = [buildTask()];
      repository.findAll.mockResolvedValue(tasks);

      await expect(service.findAll()).resolves.toBe(tasks);
    });
  });

  describe('create', () => {
    it('builds a task with an id and a creation date, and saves it', async () => {
      const created = await service.create({ title: 'Ship it' });

      expect(created.title).toBe('Ship it');
      expect(created.id).toEqual(expect.any(String));
      expect(created.createdAt).toBeInstanceOf(Date);
      expect(repository.createIfTitleAbsent).toHaveBeenCalledWith(created);
    });

    it('trims the title before saving', async () => {
      const created = await service.create({ title: '  Ship it  ' });

      expect(created.title).toBe('Ship it');
    });

    it('throws a DuplicateTaskTitleError when the repository reports the title as taken', async () => {
      repository.createIfTitleAbsent.mockResolvedValue(null);

      await expect(
        service.create({ title: '  Write tests ' }),
      ).rejects.toMatchObject({
        constructor: DuplicateTaskTitleError,
        title: 'Write tests',
      });
    });
  });
});
