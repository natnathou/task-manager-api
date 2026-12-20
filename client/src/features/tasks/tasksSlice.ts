import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { REQUEST_STATUS, type RequestStatus } from '../../shared/types/request-status'
import * as tasksApi from './api'
import type { Task } from './types'

interface TasksSliceState {
  items: Task[]
  /** Loading the list. */
  status: RequestStatus
  error: string | null
  /** Creating a task. */
  createStatus: RequestStatus
  createError: string | null
}

export const initialState: TasksSliceState = {
  items: [],
  status: REQUEST_STATUS.IDLE,
  error: null,
  createStatus: REQUEST_STATUS.IDLE,
  createError: null,
}

const UNKNOWN_ERROR = 'Something went wrong. Please try again.'

export const fetchTasks = createAsyncThunk(
  'tasks/fetch',
  (_arg: void, { signal }) => tasksApi.getTasks(signal),
)

export const createTask = createAsyncThunk(
  'tasks/create',
  (title: string, { signal }) => tasksApi.createTask(title, signal),
)

const tasksSlice = createSlice({
  name: 'tasks',
  initialState,
  reducers: {
    /** The user is editing again: the last submit's error no longer applies. */
    clearCreateError(state) {
      state.createError = null
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchTasks.pending, (state) => {
        state.status = REQUEST_STATUS.LOADING
        state.error = null
      })
      .addCase(fetchTasks.fulfilled, (state, action) => {
        state.status = REQUEST_STATUS.SUCCEEDED
        // A slow list response can arrive after a task was created: keep the tasks
        // already known that it does not contain, instead of overwriting them.
        const received = new Set(action.payload.map((task) => task.id))
        state.items = [
          ...action.payload,
          ...state.items.filter((task) => !received.has(task.id)),
        ]
      })
      .addCase(fetchTasks.rejected, (state, action) => {
        // An aborted request is replaced by a newer one: not an error.
        if (action.meta.aborted) return
        state.status = REQUEST_STATUS.FAILED
        state.error = action.error.message ?? UNKNOWN_ERROR
      })
      .addCase(createTask.pending, (state) => {
        state.createStatus = REQUEST_STATUS.LOADING
        state.createError = null
      })
      .addCase(createTask.fulfilled, (state, action) => {
        state.createStatus = REQUEST_STATUS.SUCCEEDED
        // A list response may already contain the new task (the server creates it
        // before answering the POST): do not add it twice.
        if (!state.items.some((task) => task.id === action.payload.id)) {
          state.items.push(action.payload)
        }
      })
      .addCase(createTask.rejected, (state, action) => {
        if (action.meta.aborted) return
        state.createStatus = REQUEST_STATUS.FAILED
        state.createError = action.error.message ?? UNKNOWN_ERROR
      })
  },
})

export const { clearCreateError } = tasksSlice.actions
export const tasksReducer = tasksSlice.reducer
