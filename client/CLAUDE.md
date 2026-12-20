# Client (React + Vite + TypeScript)

Follow the root `CLAUDE.md`. This file covers how code is written in `client/`. The backend contract is in `backend/CLAUDE.md` (API contract section).

## Requirements from the spec
- Task list view fetched from `GET /api/tasks`.
- Create task form calling `POST /api/tasks`, with client-side validation.
- Loading state, empty state and error messaging (for example an API failure alert).
- Health status indicator: green/red badge from `GET /health`.
- Clean component separation, state management (Redux Toolkit) for API calls, standard styling (CSS Modules).
- Responsive layout.

## Structure
Organize by feature module, like the backend, not by technical layer. Pages compose features. Each feature owns its API calls, slice, hooks, components and types. Remove the Vite template demo (logos, counter, links) from `App.tsx` and `App.css`.

```
src/
  main.tsx                 bootstrap: store Provider
  App.tsx                  app shell: renders the page(s)
  pages/                   one folder per page, composes features, owns the page layout
    TasksPage/
      TasksPage.tsx        HealthBadge + TaskForm + TaskList
      TasksPage.module.css
  app/
    store.ts               configureStore, RootState, AppDispatch (imports each feature slice)
    hooks.ts               typed useAppDispatch / useAppSelector
  features/
    tasks/
      api.ts               getTasks, createTask
      tasksSlice.ts        state, reducers, thunks (fetchTasks, createTask)
      useTasks.ts          hook over the slice, used by the components
      types.ts             Task, CreateTaskPayload
      components/
        TaskList/          list + loading, empty and error states
        TaskItem/
        TaskForm/          controlled form + client-side validation
        (each folder: Component.tsx + Component.module.css)
    health/
      api.ts               getHealth
      healthSlice.ts       state, thunk (fetchHealth)
      useHealth.ts         hook over the slice, polling
      types.ts
      components/
        HealthBadge/
  shared/                  code used by several features
    api/client.ts          one fetch wrapper (base URL, JSON, error handling)
    components/            generic UI (today: Alert, with an optional Retry button)
    types/                 shared types (request-status: idle | loading | succeeded | failed)
```

Rules for modules:
- Pages are the only place that assembles several features into a screen. Pages import features (through their `index.ts`) and `shared/`; features never import pages.
- Pages contain layout and composition, no business logic and no direct API calls.
- There is one page today (`TasksPage`). Add `react-router-dom` only when a second page exists; until then `App.tsx` renders `TasksPage` directly.
- A feature imports from `shared/` and `app/hooks`, never from another feature's internals. If two features need the same thing, move it to `shared/` (on the second real use).
- Each feature exposes what others may use through an `index.ts`; imports from outside the feature go through it.
- `app/store.ts` is the only place that knows every slice.

## React patterns
- **Components**: function components, typed props, one responsibility each. Presentational components receive data and callbacks through props; they do not call `fetch`.
- **API layer**: network code lives in each feature's `api.ts`, built on the shared fetch wrapper in `shared/api/client.ts`. Components never call `fetch` directly, hooks never build URLs inline.
- **State management**: Redux Toolkit. One slice per domain (`tasks`, `health`), each with `status` (`idle | loading | succeeded | failed`), `error` and data. Async work lives in `createAsyncThunk` calling the feature's `api.ts`. Reducers stay pure; no side effects outside thunks. Use `configureStore` only (no hand-written reducers/middleware setup) and typed `useAppDispatch` / `useAppSelector`.
- **Hooks**: `useTasks` and `useHealth` wrap their feature's slice (select + dispatch) and expose a small interface. Components consume these hooks and never touch the store directly.
- **Local state**: UI-only state (form input values, open/closed) stays in `useState`; do not put it in Redux.
- **Forms**: controlled inputs. Validate before sending (title required, trimmed, non-empty), show the message next to the field, disable submit while sending. Server 400 errors are also displayed.
- **UI states**: every data-driven view handles loading, empty and error explicitly. Errors show a message and a retry action.
- **Health badge**: green when `GET /health` returns `status: 'ok'`, red on failure or network error. Poll with a chained `setTimeout` (the next check is scheduled when the previous one has finished, so checks never overlap), and clear the timer and abort the request in the effect cleanup.
- **Effects**: clean up subscriptions, timers and in-flight requests (`AbortController`). No state updates after unmount.
- **Accessibility**: labelled inputs, `role="alert"` for errors, `aria-live` for status changes, visible focus, colors not the only signal (the badge also has text).

## SOLID and DRY, the React way
- **Single responsibility**: component renders, hook exposes state, slice owns state and thunks, `api.ts` talks to the network. If a file does two of these, split it.
- **Open/closed**: extend through props and composition, not by adding flags to a component.
- **Dependency inversion**: components depend on hooks, hooks on the store, thunks on the feature's `api.ts`; swapping the data source touches `api.ts` only.
- **DRY**: one fetch wrapper, one place for the API base URL and error handling, types defined once in the feature's `types.ts`. Extract a component or hook on the second real use, not before.

## API access
- Use relative URLs (`/api/tasks`, `/health`: the API lives under the `/api` prefix, except `/health`). In development, the Vite dev server proxies them to the backend on port 3000 (`server.proxy` in `vite.config.ts`).
- API types mirror the backend response shape; update both sides together.

## Styling
- CSS Modules (`*.module.css`) per component, plain CSS variables for colors and spacing in `index.css`.
- Mobile-first, responsive without a UI framework.

## Style
- TypeScript strict habits: typed props and API responses, no `any`.
- Run `npm run lint` and `npm run build` before finishing a change (`build` runs `tsc -b`).
- Comments explain why, not what.
- **No `enum` on the client**: `tsconfig.app.json` sets `erasableSyntaxOnly`, which forbids enums. For a closed set of values use an `as const` object plus a derived union type (`REQUEST_STATUS`, `HEALTH_STATE`). The enum rule of `backend/CLAUDE.md` does not apply here; the intent is the same (no repeated string literals).
- Imports are type-only where possible (`verbatimModuleSyntax`).
- A server error shown under the form (400 or 409) is dismissed as soon as the user edits the title (`clearCreateError`, called from the form through `useTasks`).
- The task list reload cancels a request still in flight, and a list response is merged with the tasks already known, so a slow response cannot erase a task that was just created. Do not use the thunk `condition` option to skip a fetch while one is loading: under StrictMode the first request is aborted, its `loading` state remains, and the second request would be skipped.
- `client/package.json` declares `engines.node >= 22.12.0` (Vitest's requirement).
- The health badge checks `GET /health` on load, then 30 seconds after each previous check has finished (chained `setTimeout`, not `setInterval`; no page reload), and stops when the page unmounts. A periodic check never flickers the badge (no `pending` case in `healthSlice`).

## Testing
Use the `write-client-tests` skill (`.claude/skills/write-client-tests`).
- The spec requires tests and 80% coverage for the backend only. On the client we write a few unit tests for the **slice logic** (reducers, thunks with `api.ts` mocked, pure validation rules) and nothing else.
- No component or rendering tests, no coverage threshold.
- Stack: Vitest (already installed), beside the code (`*Slice.test.ts`, `validation.test.ts`). Run with `npm test` in `client/`.
- Never write a test just to have a test, and never mock just to mock.
