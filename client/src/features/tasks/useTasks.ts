import { useCallback, useEffect, useRef } from 'react'
import { useAppDispatch, useAppSelector } from '../../app/hooks'
import { REQUEST_STATUS } from '../../shared/types/request-status'
import { clearCreateError, createTask, fetchTasks } from './tasksSlice'

export function useTasks() {
  const dispatch = useAppDispatch()
  const { items, status, error, createStatus, createError } = useAppSelector(
    (root) => root.tasks,
  )

  const inFlight = useRef<{ abort: () => void } | null>(null)

  /** Loads the list, cancelling a request that is still running. */
  const reload = useCallback(() => {
    inFlight.current?.abort()
    inFlight.current = dispatch(fetchTasks())
  }, [dispatch])

  useEffect(() => {
    reload()
    return () => inFlight.current?.abort()
  }, [reload])

  const dismissCreateError = useCallback(() => {
    dispatch(clearCreateError())
  }, [dispatch])

  /** Resolves to true when the task was created, false when the API refused it. */
  const create = useCallback(
    async (title: string): Promise<boolean> => {
      const result = await dispatch(createTask(title))
      return createTask.fulfilled.match(result)
    },
    [dispatch],
  )

  return {
    tasks: items,
    status,
    error,
    reload,
    create,
    dismissCreateError,
    isCreating: createStatus === REQUEST_STATUS.LOADING,
    createError,
  }
}
