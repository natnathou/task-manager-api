import { request } from '../../shared/api/client'
import type { Task } from './types'

export function getTasks(signal?: AbortSignal): Promise<Task[]> {
  return request<Task[]>('/api/tasks', { signal })
}

export function createTask(title: string, signal?: AbortSignal): Promise<Task> {
  return request<Task>('/api/tasks', {
    method: 'POST',
    body: JSON.stringify({ title }),
    signal,
  })
}
