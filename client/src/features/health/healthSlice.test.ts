import { describe, expect, it } from 'vitest'
import { fetchHealth, healthReducer, initialState } from './healthSlice'
import { HEALTH_STATE } from './types'

describe('healthReducer', () => {
  it('starts as checking, with no uptime', () => {
    expect(initialState).toEqual({ state: HEALTH_STATE.CHECKING, uptime: null })
  })

  it('is up with the uptime when the API answers ok', () => {
    const after = healthReducer(
      initialState,
      fetchHealth.fulfilled({ status: 'ok', uptime: 12.5 }, 'req', undefined),
    )

    expect(after).toEqual({ state: HEALTH_STATE.UP, uptime: 12.5 })
  })

  it('is down when the API answers with another status', () => {
    const up = { state: HEALTH_STATE.UP, uptime: 10 }

    const after = healthReducer(
      up,
      fetchHealth.fulfilled({ status: 'degraded', uptime: 10 }, 'req', undefined),
    )

    expect(after).toEqual({ state: HEALTH_STATE.DOWN, uptime: null })
  })

  it('is down when the request fails', () => {
    const up = { state: HEALTH_STATE.UP, uptime: 10 }

    const after = healthReducer(
      up,
      fetchHealth.rejected(new Error('Cannot reach the server'), 'req', undefined),
    )

    expect(after).toEqual({ state: HEALTH_STATE.DOWN, uptime: null })
  })

  it('recovers to up after being down', () => {
    const down = { state: HEALTH_STATE.DOWN, uptime: null }

    const after = healthReducer(
      down,
      fetchHealth.fulfilled({ status: 'ok', uptime: 1 }, 'req', undefined),
    )

    expect(after.state).toBe(HEALTH_STATE.UP)
  })

  it('does not flicker while a periodic check is running', () => {
    const up = { state: HEALTH_STATE.UP, uptime: 10 }

    expect(healthReducer(up, fetchHealth.pending('req', undefined))).toEqual(up)
  })

  it('ignores an aborted check, so leaving the page does not turn the badge red', () => {
    const up = { state: HEALTH_STATE.UP, uptime: 10 }
    const aborted = Object.assign(new Error('aborted'), { name: 'AbortError' })

    expect(
      healthReducer(up, fetchHealth.rejected(aborted, 'req', undefined)),
    ).toEqual(up)
  })
})
