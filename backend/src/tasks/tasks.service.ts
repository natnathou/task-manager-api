import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { CreateTaskDto } from './dto/create-task.dto';
import { Task } from './entities/task.entity';
import { DuplicateTaskTitleError } from './errors/duplicate-task-title.error';
import { TasksRepository } from './tasks.repository';

@Injectable()
export class TasksService {
  constructor(private readonly tasksRepository: TasksRepository) {}

  findAll(): Promise<Task[]> {
    return this.tasksRepository.findAll();
  }

  async create(dto: CreateTaskDto): Promise<Task> {
    const title = dto.title.trim();

    const created = await this.tasksRepository.createIfTitleAbsent({
      id: randomUUID(),
      title,
      createdAt: new Date(),
    });
    if (!created) {
      throw new DuplicateTaskTitleError(title);
    }
    return created;
  }
}
