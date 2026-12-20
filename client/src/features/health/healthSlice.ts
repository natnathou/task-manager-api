import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { getHealth } from './api'
import { HEALTH_STATE, HEALTHY_STATUS, type HealthState } from './types'

interface HealthSliceState {
  state: HealthState
  uptime: number | null
}

export const initialState: HealthSliceState = {
  state: HEALTH_STATE.CHECKING,
  uptime: null,
}

export const fetchHealth = createAsyncThunk(
  'health/fetch',
  (_arg: void, { signal }) => getHealth(signal),
)

const healthSlice = createSlice({
  name: 'health',
  initialState,
  reducers: {},
  // No `pending` case on purpose: a periodic check must not flicker the badge.
  extraReducers: (builder) => {
    builder
      .addCase(fetchHealth.fulfilled, (state, action) => {
        const isOk = action.payload.status === HEALTHY_STATUS
        state.state = isOk ? HEALTH_STATE.UP : HEALTH_STATE.DOWN
        state.uptime = isOk ? action.payload.uptime : null
      })
      .addCase(fetchHealth.rejected, (state, action) => {
        if (action.meta.aborted) return
        state.state = HEALTH_STATE.DOWN
        state.uptime = null
      })
  },
})

export const healthReducer = healthSlice.reducer
