import { HealthBadge, useHealth } from '../../features/health'
import { TaskForm, TaskList, useTasks } from '../../features/tasks'
import { REQUEST_STATUS } from '../../shared/types/request-status'
import styles from './TasksPage.module.css'

export function TasksPage() {
  const health = useHealth()
  const {
    tasks,
    status,
    error,
    reload,
    create,
    dismissCreateError,
    isCreating,
    createError,
  } = useTasks()

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>Tasks</h1>
        <HealthBadge state={health.state} uptime={health.uptime} />
      </header>
      <TaskForm
        onCreate={create}
        isSubmitting={isCreating}
        submitError={createError}
        onEdit={dismissCreateError}
      />
      <section aria-label="Task list" aria-busy={status === REQUEST_STATUS.LOADING}>
        <TaskList tasks={tasks} status={status} error={error} onRetry={reload} />
      </section>
    </main>
  )
}
