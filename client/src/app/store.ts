import { configureStore } from '@reduxjs/toolkit'
import { healthReducer } from '../features/health'
import { tasksReducer } from '../features/tasks'

export const store = configureStore({
  reducer: {
    tasks: tasksReducer,
    health: healthReducer,
  },
})

export type RootState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch
