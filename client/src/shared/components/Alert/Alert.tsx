import styles from './Alert.module.css'

interface AlertProps {
  message: string
  onRetry?: () => void
}

export function Alert({ message, onRetry }: AlertProps) {
  return (
    <div className={styles.alert} role="alert">
      <span>{message}</span>
      {onRetry && (
        <button type="button" className={styles.retry} onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  )
}
