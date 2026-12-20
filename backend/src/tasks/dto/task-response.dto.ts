import { Task } from '../entities/task.entity';

export class TaskResponseDto {
  id: string;
  title: string;
  /** Serialized as an ISO 8601 string in the JSON response. */
  createdAt: Date;

  static from(task: Task): TaskResponseDto {
    const dto = new TaskResponseDto();
    dto.id = task.id;
    dto.title = task.title;
    dto.createdAt = task.createdAt;
    return dto;
  }
}
