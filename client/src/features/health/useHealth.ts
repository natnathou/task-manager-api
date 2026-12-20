import { useEffect } from 'react'
import { useAppDispatch, useAppSelector } from '../../app/hooks'
import { fetchHealth } from './healthSlice'

export const HEALTH_POLL_INTERVAL_MS = 30_000

/**
 * Checks the API now, then 30 seconds after each check has finished, and
 * exposes the latest state. Chaining `setTimeout` (rather than `setInterval`)
 * guarantees checks never overlap when the API is slow to answer.
 */
export function useHealth() {
  const dispatch = useAppDispatch()
  const { state, uptime } = useAppSelector((root) => root.health)

  useEffect(() => {
    let stopped = false
    let timer: ReturnType<typeof setTimeout> | undefined
    let inFlight: { abort: () => void } | undefined

    async function check() {
      const request = dispatch(fetchHealth())
      inFlight = request
      await request // a thunk promise never rejects
      if (!stopped) timer = setTimeout(check, HEALTH_POLL_INTERVAL_MS)
    }
    void check()

    return () => {
      stopped = true
      clearTimeout(timer)
      inFlight?.abort()
    }
  }, [dispatch])

  return { state, uptime }
}
