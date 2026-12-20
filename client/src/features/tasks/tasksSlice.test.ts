import { configureStore } from '@reduxjs/toolkit'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../shared/api/client'
import { REQUEST_STATUS } from '../../shared/types/request-status'
import * as tasksApi from './api'
import {
  clearCreateError,
  createTask,
  fetchTasks,
  initialState,
  tasksReducer,
} from './tasksSlice'
import type { Task } from './types'

vi.mock('./api')

const task = (overrides: Partial<Task> = {}): Task => ({
  id: 'id-1',
  title: 'Write tests',
  createdAt: '2026-01-01T00:00:00.000Z',
  ...overrides,
})

const abortError = () => Object.assign(new Error('aborted'), { name: 'AbortError' })

describe('tasksReducer', () => {
  describe('loading the list', () => {
    it('is loading while the request runs and clears the previous error', () => {
      const before = { ...initialState, status: REQUEST_STATUS.FAILED, error: 'old' }

      const after = tasksReducer(before, fetchTasks.pending('req', undefined))

      expect(after.status).toBe(REQUEST_STATUS.LOADING)
      expect(after.error).toBeNull()
    })

    it('stores the tasks on success', () => {
      const tasks = [task(), task({ id: 'id-2', title: 'Ship it' })]

      const after = tasksReducer(
        initialState,
        fetchTasks.fulfilled(tasks, 'req', undefined),
      )

      expect(after.status).toBe(REQUEST_STATUS.SUCCEEDED)
      expect(after.items).toEqual(tasks)
    })

    it('keeps a task created while the list was loading, without duplicating it', () => {
      const created = task({ id: 'id-2', title: 'Ship it' })
      const before = { ...initialState, items: [created] }

      const after = tasksReducer(
        before,
        // A slow list response that does not know the new task yet, but knows another.
        fetchTasks.fulfilled([task()], 'req', undefined),
      )
      const again = tasksReducer(
        after,
        fetchTasks.fulfilled([task(), created], 'req', undefined),
      )

      expect(after.items).toEqual([task(), created])
      expect(again.items).toEqual([task(), created])
    })

    it('stores the error message on failure', () => {
      const after = tasksReducer(
        initialState,
        fetchTasks.rejected(new Error('Cannot reach the server'), 'req', undefined),
      )

      expect(after.status).toBe(REQUEST_STATUS.FAILED)
      expect(after.error).toBe('Cannot reach the server')
    })

    it('ignores an aborted request, which is replaced by a newer one', () => {
      const loading = { ...initialState, status: REQUEST_STATUS.LOADING }

      const after = tasksReducer(
        loading,
        fetchTasks.rejected(abortError(), 'req', undefined),
      )

      expect(after).toEqual(loading)
    })
  })

  describe('creating a task', () => {
    it('is creating while the request runs and clears the previous error', () => {
      const before = { ...initialState, createError: 'old' }

      const after = tasksReducer(before, createTask.pending('req', 'Ship it'))

      expect(after.createStatus).toBe(REQUEST_STATUS.LOADING)
      expect(after.createError).toBeNull()
    })

    it('adds the created task to the list', () => {
      const before = { ...initialState, items: [task()] }
      const created = task({ id: 'id-2', title: 'Ship it' })

      const after = tasksReducer(
        before,
        createTask.fulfilled(created, 'req', 'Ship it'),
      )

      expect(after.createStatus).toBe(REQUEST_STATUS.SUCCEEDED)
      expect(after.items).toEqual([task(), created])
    })

    it('does not add a created task that a list response already contained', () => {
      const created = task({ id: 'id-2', title: 'Ship it' })
      const before = { ...initialState, items: [task(), created] }

      const after = tasksReducer(
        before,
        createTask.fulfilled(created, 'req', 'Ship it'),
      )

      expect(after.items).toEqual([task(), created])
    })

    it('clears the create error when the user edits the title again', () => {
      const failed = {
        ...initialState,
        createStatus: REQUEST_STATUS.FAILED,
        createError: 'already exists',
      }

      const after = tasksReducer(failed, clearCreateError())

      expect(after.createError).toBeNull()
    })

    it('keeps the list and stores the error when the API refuses', () => {
      const before = { ...initialState, items: [task()] }

      const after = tasksReducer(
        before,
        createTask.rejected(new Error('already exists'), 'req', 'Write tests'),
      )

      expect(after.createStatus).toBe(REQUEST_STATUS.FAILED)
      expect(after.createError).toBe('already exists')
      expect(after.items).toEqual([task()])
    })
  })
})

describe('tasks thunks', () => {
  const buildStore = () => configureStore({ reducer: { tasks: tasksReducer } })

  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('fetchTasks fills the store from the API', async () => {
    vi.mocked(tasksApi.getTasks).mockResolvedValue([task()])
    const store = buildStore()

    await store.dispatch(fetchTasks())

    expect(store.getState().tasks.items).toEqual([task()])
    expect(store.getState().tasks.status).toBe(REQUEST_STATUS.SUCCEEDED)
  })

  it('fetchTasks keeps the API error message', async () => {
    vi.mocked(tasksApi.getTasks).mockRejectedValue(
      new ApiError('Cannot reach the server. Please try again.', 0),
    )
    const store = buildStore()

    await store.dispatch(fetchTasks())

    expect(store.getState().tasks.status).toBe(REQUEST_STATUS.FAILED)
    expect(store.getState().tasks.error).toBe(
      'Cannot reach the server. Please try again.',
    )
  })

  it('createTask appends the created task', async () => {
    const created = task({ title: 'Ship it' })
    vi.mocked(tasksApi.createTask).mockResolvedValue(created)
    const store = buildStore()

    await store.dispatch(createTask('Ship it'))

    expect(tasksApi.createTask).toHaveBeenCalledWith('Ship it', expect.anything())
    expect(store.getState().tasks.items).toEqual([created])
  })

  it('createTask shows the API message for a duplicate title (409)', async () => {
    vi.mocked(tasksApi.createTask).mockRejectedValue(
      new ApiError('A task titled "Ship it" already exists', 409),
    )
    const store = buildStore()

    await store.dispatch(createTask('Ship it'))

    expect(store.getState().tasks.createStatus).toBe(REQUEST_STATUS.FAILED)
    expect(store.getState().tasks.createError).toBe(
      'A task titled "Ship it" already exists',
    )
    expect(store.getState().tasks.items).toEqual([])
  })
})
