import {
  Body,
  ConflictException,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
} from '@nestjs/common';
import { CreateTaskDto } from './dto/create-task.dto';
import { TaskResponseDto } from './dto/task-response.dto';
import { DuplicateTaskTitleError } from './errors/duplicate-task-title.error';
import { TasksService } from './tasks.service';

@Controller('tasks')
export class TasksController {
  constructor(private readonly tasksService: TasksService) {}

  @Get()
  async findAll(): Promise<TaskResponseDto[]> {
    const tasks = await this.tasksService.findAll();
    return tasks.map((task) => TaskResponseDto.from(task));
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@Body() dto: CreateTaskDto): Promise<TaskResponseDto> {
    try {
      const task = await this.tasksService.create(dto);
      return TaskResponseDto.from(task);
    } catch (error) {
      throw this.toHttpError(error);
    }
  }

  /** Single place where domain errors become HTTP errors. */
  private toHttpError(error: unknown): unknown {
    if (error instanceof DuplicateTaskTitleError) {
      return new ConflictException(error.message);
    }
    return error;
  }
}
