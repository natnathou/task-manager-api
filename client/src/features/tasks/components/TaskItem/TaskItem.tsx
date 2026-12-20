import type { Task } from '../../types'
import styles from './TaskItem.module.css'

interface TaskItemProps {
  task: Task
}

const dateFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
})

export function TaskItem({ task }: TaskItemProps) {
  return (
    <li className={styles.item}>
      <span className={styles.title}>{task.title}</span>
      <time className={styles.date} dateTime={task.createdAt}>
        {dateFormat.format(new Date(task.createdAt))}
      </time>
    </li>
  )
}
