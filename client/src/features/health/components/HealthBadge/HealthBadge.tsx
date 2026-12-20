import { HEALTH_STATE, type HealthState } from '../../types'
import styles from './HealthBadge.module.css'

interface HealthBadgeProps {
  state: HealthState
  /** Seconds since the API started, shown as a tooltip when known. */
  uptime: number | null
}

const LABELS: Record<HealthState, string> = {
  [HEALTH_STATE.CHECKING]: 'Checking API…',
  [HEALTH_STATE.UP]: 'API online',
  [HEALTH_STATE.DOWN]: 'API offline',
}

export function HealthBadge({ state, uptime }: HealthBadgeProps) {
  return (
    <span
      className={`${styles.badge} ${styles[state]}`}
      role="status"
      title={uptime === null ? undefined : `API uptime: ${Math.round(uptime)} s`}
    >
      <span className={styles.dot} aria-hidden="true" />
      {LABELS[state]}
    </span>
  )
}
