/** Value of `status` when the API is healthy. */
export const HEALTHY_STATUS = 'ok'

/** Response of GET /health. */
export interface HealthResponse {
  status: string
  /** Seconds since the API process started. */
  uptime: number
}

export const HEALTH_STATE = {
  CHECKING: 'checking',
  UP: 'up',
  DOWN: 'down',
} as const

export type HealthState = (typeof HEALTH_STATE)[keyof typeof HEALTH_STATE]
