# Backend plan

Scope: `backend/` (NestJS 10). Follows `CLAUDE.md` and `backend/CLAUDE.md`.

**Status: implemented.** 60 tests pass (42 unit, 10 integration, 8 e2e), lint is clean, and the app was run by hand in development and production modes. This document records what was built and what is left.

## Decisions taken
1. **Duplicate title returns 409.** Creating a task whose title already exists (case-insensitive, after trim) throws the domain error `DuplicateTaskTitleError` in the service; the controller maps it to `409 Conflict`. Not required by the spec: it gives the service real logic and an error path to unit-test. It is the one behavior a reviewer posting the same title twice would notice.
2. **Task fields:** `id` (UUID), `title`, `createdAt` (a `Date`, serialized as an ISO 8601 string in JSON).
3. **Configuration** follows https://docs.nestjs.com/application/configuration: one committed env file per environment, flat UPPERCASE keys named by a `ConfigKey` enum, validated at startup.

## Architecture
```
Controller  ->  Service  ->  TasksRepository  ->  DatabaseService (simulated DB)
 HTTP only     business      queries for tasks     in-memory engine, async,
 request DTO   logic +                              copies on read/write,
 in, response  domain errors,                       optional simulated latency
 DTO out       returns entities
```
- The controller receives a request DTO and returns a response DTO. The service returns entities; the controller maps them (`TaskResponseDto.from(task)`) and turns domain errors into HTTP errors.
- `DatabaseService` is the only class that knows data lives in memory. Replacing it with a real driver later touches this layer and, at most, the repository.
- Enums replace repeated string literals: `Environment`, `ConfigKey`, `HealthStatus`, `Collection`.

## Structure
```
backend/
  .env.development            committed: HOST=localhost, all log levels, CORS for the Vite origin
  .env.production.example     committed template: HOST=0.0.0.0, quieter logs, CORS disabled
  .env.production             NOT committed (git-ignored), created on the server from the template
  src/
    main.ts                   bootstrap: config, log levels, CORS, setupApp, listen on HOST:PORT
    app.setup.ts              setupApp(app): global ValidationPipe (shared with e2e tests)
    app.module.ts             ConfigModule, DatabaseModule, TasksModule, HealthModule, LoggerMiddleware
    config/                   config-key.enum, environment.enum, env.validation (+ spec), config.options (+ spec)
    database/                 DatabaseService (+ spec), collection.enum, DatabaseModule (global)
    common/                   LoggerMiddleware (+ spec)
    health/                   controller, module, health-status.enum, dto/health-response.dto
    tasks/                    controller (+ spec), service (+ spec), repository, module,
                              dto/ (create-task.dto + spec, task-response.dto),
                              entities/task.entity, errors/duplicate-task-title.error
  test/
    config.int-spec.ts        the dev env file and the production template, loaded and validated through ConfigModule
    tasks.int-spec.ts         service + repository + database, nothing mocked
    tasks.e2e-spec.ts         HTTP contract of /api/tasks (supertest)
    health.e2e-spec.ts        HTTP contract of /health (supertest)
```

## Behavior
- `GET /health` returns 200 `{ status: 'ok', uptime }` (seconds).
- `GET /api/tasks` returns 200 with `TaskResponseDto[]`.
- `POST /api/tasks` returns 201 with a `TaskResponseDto`; the title is trimmed.
  - 400: title missing, empty, whitespace-only, not a string, longer than 200, or an unknown field in the body.
  - 409: title already exists.
- Every request is logged: `POST /api/tasks 201 1ms`.

## Configuration
- Files: `.env.development` is committed (no secrets). **`.env.production` is never committed**; the committed `.env.production.example` is its template. `NODE_ENV` picks the file (set by the npm scripts; `development` by default). In development and tests, `.env.development` is the fallback; in production there is no fallback, so a missing file or variable stops the app at startup instead of silently using development values. Variables already in the process win over the files, so Docker or Terraform inject the production values at run time.
- Keys: `NODE_ENV`, `HOST`, `PORT`, `LOG_LEVELS` (comma-separated), `CORS_ORIGIN` (empty disables CORS), `DB_LATENCY_MS`.
- Validated at startup by `validate` in `config/env.validation.ts` (class-validator). All are required except `CORS_ORIGIN`; the app refuses to start on a missing or invalid value.
- Read with `ConfigService<EnvironmentVariables, true>` and `get(ConfigKey.PORT, { infer: true })`; a raw string key does not compile.

| | development | production |
|---|---|---|
| `HOST` | `localhost` | `0.0.0.0` (so Docker can forward traffic) |
| `PORT` | 3000 | 3000 inside the container; EC2 publishes it on 80 (`docker run -p 80:3000`) |
| `LOG_LEVELS` | log, warn, error, debug, verbose | log, warn, error |
| `CORS_ORIGIN` | `http://localhost:5173` (Vite) | empty (same origin) |
| `DB_LATENCY_MS` | 0 | 0 |

## Tests
One npm command per level, plus the full suite:

| Command | What | Count |
|---|---|---|
| `npm run test:unit` | `src/**/*.spec.ts` | 42 |
| `npm run test:int` | `test/*.int-spec.ts` | 10 |
| `npm run test:e2e` | `test/*.e2e-spec.ts` | 8 |
| `npm test` | all levels | 60 |
| `npm run test:cov` | all levels, with coverage and the 80% threshold | 60 |

- Unit: `TasksService` (repository mocked), `TasksController` error mapping (service mocked), `CreateTaskDto` rules, `LoggerMiddleware`, `DatabaseService`, `validate` of the environment.
- Integration: service + repository + real `DatabaseService`; the development env file and the production template loaded and validated through `ConfigModule`.
- e2e (supertest): the full HTTP contract of `/api/tasks` and `/health`, including the response DTO shape.
- Coverage: the configured run reports 100% statements / 92.9% branches / 100% functions / 100% lines, **excluding** `main.ts`, `*.module.ts` and `*.entity.ts` (bootstrap and declarations without logic). **Without those exclusions: 92.5% statements, 89.7% branches, 97.5% functions, 91.4% lines.** Both are above the 80% the assignment asks for.
- Jest note: `process.env` is saved and restored around the config integration tests, because `ConfigModule` copies the variables it loads into `process.env`.

## Lessons worth remembering (for `docs/ai-notes.md`)
- `reflect-metadata` had to be imported in `env.validation.ts`: `enableImplicitConversion` fails without it when the file is used outside the Nest bootstrap.
- The first configuration (TypeScript defaults files, `ignoreEnvFile`, nested `app.*` keys) did not follow the NestJS documentation and was redone with env files, flat keys and `infer`.
- Under Jest, a `Date` copied by `structuredClone` fails `instanceof Date` (different realm); the test uses `util.types.isDate`.

## Review outcome
The `reviewer` agent found no blocker. Everything it reported was fixed:
- **Race on the duplicate title** (check with `findAll`, then insert, with an `await` in between): replaced by `DatabaseService.insertIfAbsent`, where the check and the insert are one synchronous step; `TasksRepository.createIfTitleAbsent` uses it and the service throws `DuplicateTaskTitleError` when it returns `null`. Covered by a unit test with simulated latency (verified to fail with the race reintroduced) and an integration test with two concurrent creates.
- `DatabaseService` now takes the `Collection` enum, not a string.
- The 400 matrix lives only in `create-task.dto.spec.ts`; e2e keeps one 400 case plus the unknown-field case.
- An empty value for a required variable (for example `DB_LATENCY_MS=`) is now rejected.
- API contract in `backend/CLAUDE.md` lists the 409 and the 200-character limit; the `reviewer` agent checks the newer rules (enums, config, domain errors, DTOs, atomic checks); a broken skill header and stale statements in the docs were fixed.

## Remaining
- Client, Docker image, Terraform and CI/CD (see the Status table in the root README).
- The Dockerfile must set `ENV NODE_ENV=production`, keep every `.env*` file out of the image (`.dockerignore`) and take production values from `docker run --env-file`.
