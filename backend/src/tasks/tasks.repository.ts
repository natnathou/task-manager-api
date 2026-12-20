import { Injectable } from '@nestjs/common';
import { Collection } from '../database/collection.enum';
import { DatabaseService } from '../database/database.service';
import { Task } from './entities/task.entity';

@Injectable()
export class TasksRepository {
  constructor(private readonly database: DatabaseService) {}

  findAll(): Promise<Task[]> {
    return this.database.findAll<Task>(Collection.TASKS);
  }

  /**
   * Titles are unique, ignoring case. Returns the stored task, or null when
   * a task with the same title already exists.
   */
  createIfTitleAbsent(task: Task): Promise<Task | null> {
    return this.database.insertIfAbsent<Task>(
      Collection.TASKS,
      task,
      (existing, candidate) =>
        existing.title.toLowerCase() === candidate.title.toLowerCase(),
    );
  }
}
