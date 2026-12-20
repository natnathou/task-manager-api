---
name: write-client-tests
description: Client-only skill (React + Vite, `client/`). Write a few unit tests for the Redux slice logic with Vitest. Use when slice code is added or changed in client/, or when asked to add client tests. Not for the NestJS backend, and not for component or UI rendering tests.
---

Scope: `client/` only. Backend tests use the `write-backend-tests` skill.
Conventions: `client/CLAUDE.md`. Tests are written in English.

The spec requires tests (80% coverage) for the backend only. On the client we keep a few focused unit tests on the **slice logic**, nothing more: no component tests, no rendering tests, no coverage threshold.

## Stack
- Vitest (Vite's test runner), no React Testing Library, no `jsdom` needed.
- Tests sit beside the slice: `tasksSlice.test.ts`, `healthSlice.test.ts`.

## What to test
- **Reducers** (pure functions): call the reducer with a state and an action, assert the new state.
  - `fetchTasks.pending` sets `status: 'loading'`.
  - `fetchTasks.fulfilled` stores the tasks and sets `status: 'succeeded'`.
  - `fetchTasks.rejected` stores the error and sets `status: 'failed'`.
  - `createTask.fulfilled` adds the new task to the list.
  - The same for `healthSlice` (`ok` vs failure).
- **Thunks** with branching or error handling: mock the feature's `api.ts` (the only mock, to isolate the thunk from the network), dispatch on a real `configureStore`, assert the resulting state.
- **Validation rules** that live in a pure function (empty, whitespace-only, valid title), if any.

## Rules
- Test branches and error paths, not just the happy path.
- Never mock just to mock: reducers need no mock; mock `api.ts` only for thunks.
- Every test asserts state. No assertion-free tests, no snapshots.
- Keep it small: a handful of tests per slice is enough.

## Verify
1. `cd client && npm test` (Vitest, run once), then `npm run lint` and `npm run build`.
2. Report what each test covers.
