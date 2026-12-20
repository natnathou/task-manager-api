---
name: write-backend-tests
description: Backend-only skill (NestJS, `backend/`). Write tests choosing the right level (unit, integration or e2e). Use whenever code is added or changed in backend/, or when asked to add backend tests or raise backend coverage. Not for the React client.
---

Scope: `backend/` only. The client has its own testing conventions (`client/CLAUDE.md`).
Conventions: `backend/CLAUDE.md` (Testing section). Tests are written in English.

## 1. Pick the level

Not everything is a unit test. Ask what the code does:

1. **Does it contain logic?** (`if`/`else`, branching, computation, rules) → **unit test** the logic, and test every error it can raise. Dependencies are mocked.
2. **Does it orchestrate calls** (a function that chains other functions and calls the data layer / "db")? → **integration test**. Nothing mocked: real Nest DI, real repository, to prove the pieces work together.
3. **Otherwise** (the behavior is the HTTP contract: route, status code, validation, response shape) → **e2e test** with `supertest`, which simulates real HTTP calls against the app.

| Level | Use when | Real vs mocked | File |
|---|---|---|---|
| **Unit** | Branching logic and error paths | Dependencies mocked | `src/**/*.spec.ts`, beside the code |
| **Integration** | Orchestration of functions that reach the data layer | Real Nest DI, real in-memory repository | `test/*.int-spec.ts` |
| **e2e** | The HTTP contract end to end | Full `AppModule`, same pipes and middleware as `main.ts`, `supertest` | `test/*.e2e-spec.ts` |

Examples in this project:
- Unit: `TasksService` branches and errors with the repository mocked; `LoggerMiddleware` with fake `req`/`res`; a DTO checked through `validate()`.
- Integration: `TasksService` + real `TasksRepository`: `create` then `findAll` returns the created task.
- e2e (`supertest`): `POST /api/tasks` returns 201; invalid body returns 400; `GET /api/tasks` returns the list; `GET /health` returns 200 with `status` and `uptime`.

Test each behavior once, at the lowest level that proves it. Do not duplicate a unit assertion in an e2e test. Code with no branching (a one-line controller delegation) does not need its own unit test: the e2e test covers it.

## 2. Write

- Build modules with `Test.createTestingModule`.
- Never mock just to mock. Mock a dependency only when it is needed to isolate the logic under test (for example the repository in a service unit test). If a test needs no mock to stay isolated, or the mock would only replay what the real code does, use the real thing or move the test to a higher level.
- Mock with `{ provide: TasksRepository, useValue: mock }`, and only at the unit level.
- Cover error paths and edge cases (empty title, whitespace-only title, extra fields), not only the happy path.
- Share setup with `beforeEach` or small factory helpers (DRY).
- e2e: use `supertest` (`request(app.getHttpServer())`) to simulate HTTP calls; apply the same `ValidationPipe` and middleware as `main.ts`; close the app in `afterAll`.
- Every test asserts behavior. No assertion-free tests, no tests written only to raise the number.

## 3. Verify

1. `cd backend`, then run the command of each level you touched (`npm run test:unit`, `npm run test:int`, `npm run test:e2e`), then `npm test` for the full suite.
2. `npm run test:cov`: coverage includes unit, integration and e2e together and must be at least 80%.
3. Report the level chosen for each test and why, plus the coverage figures. If below 80%, list uncovered files and lines and add the missing tests at the right level.
