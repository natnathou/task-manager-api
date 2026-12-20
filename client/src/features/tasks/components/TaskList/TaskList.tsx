import { Alert } from '../../../../shared/components/Alert/Alert'
import { REQUEST_STATUS, type RequestStatus } from '../../../../shared/types/request-status'
import type { Task } from '../../types'
import { TaskItem } from '../TaskItem/TaskItem'
import styles from './TaskList.module.css'

interface TaskListProps {
  tasks: Task[]
  status: RequestStatus
  error: string | null
  onRetry: () => void
}

export function TaskList({ tasks, status, error, onRetry }: TaskListProps) {
  if (status === REQUEST_STATUS.FAILED) {
    return <Alert message={error ?? 'Could not load the tasks.'} onRetry={onRetry} />
  }

  if (status === REQUEST_STATUS.IDLE || status === REQUEST_STATUS.LOADING) {
    return (
      <p className={styles.message} role="status">
        Loading tasks…
      </p>
    )
  }

  if (tasks.length === 0) {
    return (
      <p className={styles.message}>No tasks yet. Add your first one above.</p>
    )
  }

  return (
    <ul className={styles.list}>
      {tasks.map((task) => (
        <TaskItem key={task.id} task={task} />
      ))}
    </ul>
  )
}
