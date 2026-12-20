import { request } from '../../shared/api/client'
import type { HealthResponse } from './types'

export function getHealth(signal?: AbortSignal): Promise<HealthResponse> {
  return request<HealthResponse>('/health', { signal })
}
