# Backend (NestJS 10)

Follow the root `CLAUDE.md`. This file covers how code is written in `backend/`.

## Structure
Organize by feature module, not by technical layer.

```
src/
  main.ts                 bootstrap only: config, logger levels, CORS, setupApp, listen on HOST:PORT
  app.setup.ts            setupApp(app): global prefix, request logger, global ValidationPipe, shared by main.ts and e2e tests
  app.module.ts           root module, imports feature modules, provides LoggerMiddleware
  config/                 env validation (class-validator), ConfigModule options, environment.enum.ts
  database/               DatabaseService: simulated in-memory database (global module), collection.enum.ts
  common/                 cross-cutting code shared by modules (middleware, filters, interceptors)
  tasks/
    tasks.module.ts
    tasks.controller.ts   HTTP only
    tasks.service.ts      business logic only
    tasks.repository.ts   task queries on top of DatabaseService
    dto/                  request DTOs (class-validator) and response DTOs
    entities/             domain types
    errors/               domain errors thrown by the service (plain classes, no HTTP)
  client/                 client-static.options.ts: serves the built client (ServeStaticModule), off when CLIENT_DIST_PATH is empty
  health/
    health.module.ts
    health.controller.ts
    dto/                  health response DTO
```

## Nest patterns
- **Module**: one per feature. Declares its controllers and providers, exports only what other modules need.
- **Controller**: routing, status codes (`@HttpCode`), parameter extraction. No business logic, no data access. Delegates to the service, and is the only place that translates domain errors into HTTP errors (see Errors) and service results into response DTOs (see DTO).
- **Service**: `@Injectable()`, holds business logic. Gets the repository through constructor injection and knows nothing about how data is stored. Knows nothing about HTTP either: it never imports `@nestjs/common` exceptions.
- **Repository**: `@Injectable()` class, async methods returning `Promise<T>`. It expresses the queries of one feature on top of `DatabaseService` and is the only class that knows its collection name. This keeps the Node async contract and lets tests replace it with a mock.
- **DatabaseService**: the simulated database (`src/database/`, global module). The only class that knows data lives in memory: named collections, async `findAll` / `insert`, returns copies (never internal references), optional simulated latency from config. Its collection names are the `Collection` enum, not free strings. Uniqueness is enforced by `insertIfAbsent`, where the check and the insert are one synchronous step after the simulated latency, like a unique index: never check with `findAll` and then insert. Services never use it directly, only repositories do. A real database later replaces this layer.
- **DTO**: every endpoint has a **request DTO** (when it takes input) and a **response DTO**. Never expose an entity directly to the client.
  - Request DTO: class with `class-validator` decorators (`@IsString()`, `@IsNotEmpty()`, `@Transform(trim)`), named `Create<Thing>Dto`. Never validate by hand in a controller.
  - Response DTO: plain class describing exactly what the client receives, named `<Thing>ResponseDto` (for example `TaskResponseDto`, `HealthResponseDto`), with a static `from(entity)` factory. It is the contract with the client, so internal fields can change without breaking it.
  - The **controller** is responsible for the transformation: the service returns entities (domain types), the controller maps them to response DTOs (`TaskResponseDto.from(task)`, `tasks.map(TaskResponseDto.from)`) before returning. The service never builds or knows response DTOs, and never receives HTTP-shaped input beyond the request DTO's data.
- **Validation**: global `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })`, set up once in `setupApp` (`app.setup.ts`), which both `main.ts` and the e2e tests call.
- **Middleware**: hand-written `LoggerMiddleware implements NestMiddleware`, registered as a provider of `AppModule` and mounted on the app by `setupApp` (`app.use`), not with `consumer.apply().forRoutes('*')`: with a global prefix Nest applies a `*` middleware only to `/api/*` and the excluded routes, so unknown paths (404) and static client files would not be logged. Every request is logged. Logs method, URL, status code and duration (on `res.on('finish')`) using Nest's `Logger`.
- **Errors**: two layers.
  - The service (and repository) throw **domain errors**: plain classes extending `Error`, named for the business problem (for example `TaskNotFoundError`), in the feature's `errors/` folder. They carry no status code and no HTTP or Nest import.
  - The controller catches them and rethrows the matching Nest `HttpException` (`NotFoundException`, `ConflictException`, `BadRequestException`). Unknown errors are not caught: they propagate and Nest answers 500.
  - Catch by type (`instanceof`), never by message. Keep the domain-error to HTTP mapping in one private method per controller (DRY), not repeated in each handler.
  - Invalid request bodies are rejected earlier by the `ValidationPipe` (400), not by the service.
- **Config** (follows https://docs.nestjs.com/application/configuration): `@nestjs/config` with env files per environment. `NODE_ENV` (set by the npm scripts, `development` by default) picks the file. Variables already set in the process always win over files.
  - `.env.development` is committed (no secrets) and is also the fallback for tests. **`.env.production` is never committed** (git-ignored); `.env.production.example` is the committed template. In production only `.env.production` is read, with no fallback, so a missing file cannot silently apply development values: the deployment provides the variables (for example `docker run --env-file` on EC2) and validation fails at startup if any is missing.
  - Keys are flat and **UPPERCASE**, exactly the variable name: `NODE_ENV`, `HOST`, `PORT`, `LOG_LEVELS` (comma-separated), `CORS_ORIGIN` (empty disables CORS), `DB_LATENCY_MS`, `CLIENT_DIST_PATH` (folder of the built client; empty disables serving it). Key names are the `ConfigKey` enum (`config/config-key.enum.ts`), and `EnvironmentVariables` declares its properties with them (`[ConfigKey.PORT]: number`). Read with `ConfigService<EnvironmentVariables, true>` and `get(ConfigKey.PORT, { infer: true })`: `infer` makes TypeScript check the key and give the value's type, and a raw string key does not compile. No `?? default` (defaults live in the env files).
  - Every variable is declared and validated in `config/env.validation.ts` (`validate` function with `class-validator`). All are required except `CORS_ORIGIN` and `CLIENT_DIST_PATH`; the app refuses to start on a missing or invalid value.
  - `config/config.options.ts` holds the `ConfigModule.forRoot` options and `getEnvFilePaths`, shared by `AppModule` and the integration tests (DRY).
  - `NODE_ENV=production` must be set in the production environment (the npm script and the Docker image set it). Without it the app takes the development path and loads `.env.development`.
  - Never read `process.env` outside `config/`; inject `ConfigService`. The Docker image must not contain any `.env*` file (`.dockerignore`); production values are injected at run time. No secrets exist in this app today; if one appears it comes from the environment, never from the repo.
- **Enums**: use a TypeScript `enum` (string values) instead of repeated string literals whenever a value belongs to a closed set: environments (`Environment`), health status (`HealthStatus`), collection names (`Collection`), and so on. Prefer Nest's own enums where they exist (`HttpStatus`). One enum per file, named `<name>.enum.ts` in the feature or module that owns it. Use the enum in code, validators (`@IsEnum`) and tests; never compare against a raw string. Types that come from a library as string unions (for example Nest's `LogLevel`) stay as they are.
- **Dependency injection**: constructor injection only, with `private readonly`. No `new Service()` inside classes, no static singletons.

## SOLID, the Nest way
Nest's DI container already provides the inversion: classes are the injection tokens. Do not add TypeScript interfaces, abstract classes or string tokens just to satisfy SOLID.
- **S (single responsibility)**: controller routes, service decides, repository stores, DTO validates, middleware logs. If a class does two of these, split it.
- **O (open/closed)**: extend by adding providers, modules or middleware, not by growing `if/else` chains in an existing service.
- **L (Liskov)**: if a provider is replaced (test mock, another implementation), it keeps the same method signatures and return shapes.
- **I (interface segregation)**: small, focused classes. The tasks repository exposes only what tasks need (`findAll`, `create`).
- **D (dependency inversion)**: depend on injected providers through the constructor, never `new` them. Tests swap a provider with `{ provide: TasksRepository, useValue: mock }`.

## DRY (don't repeat yourself)
- One source of truth per concern: validation rules live in the DTO, HTTP setup (pipes, middleware) lives once in `setupApp` (`app.setup.ts`) / `AppModule`, logging lives in one middleware.
- Reuse DTOs and entity types instead of redefining the same shape in service, controller and tests. The entity-to-response mapping lives once, in the response DTO's `from` factory.
- Extract a shared provider or helper on the second real occurrence, not before. No speculative abstractions.
- Tests: share setup with `beforeEach` or small factory helpers instead of copy-pasting.

## Testing
Use the `write-backend-tests` skill (`.claude/skills/write-backend-tests`) to choose the level and write tests. Three levels, each behavior tested once at the lowest level that proves it:
- **Unit** (`src/**/*.spec.ts`, beside the code): logic problems, i.e. `if`/`else` branching, and every error path. Dependencies mocked via `{ provide: TasksRepository, useValue: mock }`.
- **Integration** (`test/*.int-spec.ts`): orchestration of functions that call the data layer. Real Nest DI and real in-memory repository, nothing mocked.
- **e2e** (`test/*.e2e-spec.ts`): everything else, i.e. the HTTP contract. Use `supertest` to simulate HTTP calls against the full app with the same `ValidationPipe` and middleware as `main.ts`.
- Build modules with `Test.createTestingModule`.
- Never mock just to mock: mock only what is needed to isolate the logic under test, otherwise use the real provider.
- One npm command per level: `npm run test:unit`, `npm run test:int`, `npm run test:e2e`. `npm test` runs all three; `npm run test:cov` runs all three with coverage and must be at least 80%. Coverage is only meaningful on the full run, so there is no per-level coverage command.

## API contract
- Every route lives under the global prefix `api` (`API_PREFIX`, set in `setupApp`), because the client is served by the same server. The only exception is `GET /health`, which stays at the root (public URL for monitoring, the load balancer and the assignment). New feature controllers need no prefix of their own.
- `GET /health` returns 200 `{ status: 'ok', uptime: <seconds from process.uptime()> }`.
- `GET /api/tasks` returns 200 with an array of `TaskResponseDto`.
- `POST /api/tasks` returns 201 with the created task as a `TaskResponseDto`.
  - 400: invalid body (title required, trimmed, non-empty string, at most 200 characters, no unknown field).
  - 409: a task with the same title already exists (compared ignoring case, after trimming); the service throws `DuplicateTaskTitleError`, the controller maps it.
- Bind address and port come from config: `HOST` is `localhost` in development and `0.0.0.0` in production (required so Docker can forward traffic), `PORT` is 3000 in the container. The EC2 instance publishes it on port 80 (`docker run -p 80:3000`); the security group opens 80 (and SSH).

## Style
- TypeScript strict habits: explicit return types on public methods, no `any`.
- Run `npm run lint` and `npm run format` before finishing a change.
- Comments explain why, not what.
