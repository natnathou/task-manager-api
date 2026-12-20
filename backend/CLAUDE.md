# Backend (NestJS 10)

Follow the root `CLAUDE.md`. This file covers how code is written in `backend/`.

## Structure
Organize by feature module, not by technical layer.

```
src/
  main.ts                 bootstrap only: pipes, middleware, listen on 0.0.0.0:$PORT
  app.module.ts           root module, imports feature modules, applies middleware
  common/                 cross-cutting code shared by modules (middleware, filters, interceptors)
  tasks/
    tasks.module.ts
    tasks.controller.ts   HTTP only
    tasks.service.ts      business logic only
    tasks.repository.ts   data access only (injectable class, in-memory store)
    dto/                  request DTOs (class-validator) and response DTOs
    entities/             domain types
    errors/               domain errors thrown by the service (plain classes, no HTTP)
  health/
    health.module.ts
    health.controller.ts
    dto/                  health response DTO
```

## Nest patterns
- **Module**: one per feature. Declares its controllers and providers, exports only what other modules need.
- **Controller**: routing, status codes (`@HttpCode`), parameter extraction. No business logic, no data access. Delegates to the service, and is the only place that translates domain errors into HTTP errors (see Errors) and service results into response DTOs (see DTO).
- **Service**: `@Injectable()`, holds business logic. Gets the repository through constructor injection and knows nothing about how data is stored. Knows nothing about HTTP either: it never imports `@nestjs/common` exceptions.
- **Repository**: `@Injectable()` class, async methods returning `Promise<T>`, even for the in-memory store. This keeps the Node async contract and lets tests replace it with a mock.
- **DTO**: every endpoint has a **request DTO** (when it takes input) and a **response DTO**. Never expose an entity directly to the client.
  - Request DTO: class with `class-validator` decorators (`@IsString()`, `@IsNotEmpty()`, `@Transform(trim)`), named `Create<Thing>Dto`. Never validate by hand in a controller.
  - Response DTO: plain class describing exactly what the client receives, named `<Thing>ResponseDto` (for example `TaskResponseDto`, `HealthResponseDto`), with a static `from(entity)` factory. It is the contract with the client, so internal fields can change without breaking it.
  - The **controller** is responsible for the transformation: the service returns entities (domain types), the controller maps them to response DTOs (`TaskResponseDto.from(task)`, `tasks.map(TaskResponseDto.from)`) before returning. The service never builds or knows response DTOs, and never receives HTTP-shaped input beyond the request DTO's data.
- **Validation**: global `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })`, set up in `main.ts` and mirrored in e2e tests.
- **Middleware**: hand-written `LoggerMiddleware implements NestMiddleware`, applied in `AppModule.configure(consumer)` for all routes. Logs method, URL, status code and duration (on `res.on('finish')`) using Nest's `Logger`.
- **Errors**: two layers.
  - The service (and repository) throw **domain errors**: plain classes extending `Error`, named for the business problem (for example `TaskNotFoundError`), in the feature's `errors/` folder. They carry no status code and no HTTP or Nest import.
  - The controller catches them and rethrows the matching Nest `HttpException` (`NotFoundException`, `ConflictException`, `BadRequestException`). Unknown errors are not caught: they propagate and Nest answers 500.
  - Catch by type (`instanceof`), never by message. Keep the domain-error to HTTP mapping in one private method per controller (DRY), not repeated in each handler.
  - Invalid request bodies are rejected earlier by the `ValidationPipe` (400), not by the service.
- **Config**: read `process.env` in one place (`main.ts` for `PORT`). Add `@nestjs/config` only if configuration grows.
- **Dependency injection**: constructor injection only, with `private readonly`. No `new Service()` inside classes, no static singletons.

## SOLID, the Nest way
Nest's DI container already provides the inversion: classes are the injection tokens. Do not add TypeScript interfaces, abstract classes or string tokens just to satisfy SOLID.
- **S (single responsibility)**: controller routes, service decides, repository stores, DTO validates, middleware logs. If a class does two of these, split it.
- **O (open/closed)**: extend by adding providers, modules or middleware, not by growing `if/else` chains in an existing service.
- **L (Liskov)**: if a provider is replaced (test mock, another implementation), it keeps the same method signatures and return shapes.
- **I (interface segregation)**: small, focused classes. The tasks repository exposes only what tasks need (`findAll`, `create`).
- **D (dependency inversion)**: depend on injected providers through the constructor, never `new` them. Tests swap a provider with `{ provide: TasksRepository, useValue: mock }`.

## DRY (don't repeat yourself)
- One source of truth per concern: validation rules live in the DTO, HTTP setup (pipes, middleware) lives once in `main.ts` / `AppModule`, logging lives in one middleware.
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
- Coverage (`npm run test:cov`) includes all three levels and must be at least 80%.

## API contract
- `GET /health` returns 200 `{ status: 'ok', uptime: <seconds from process.uptime()> }`.
- `GET /tasks` returns 200 with an array of `TaskResponseDto`.
- `POST /tasks` returns 201 with the created task as a `TaskResponseDto`. Invalid body returns 400 (title required, trimmed, non-empty string).
- Bind to `0.0.0.0` and read `PORT` (container requirement).

## Style
- TypeScript strict habits: explicit return types on public methods, no `any`.
- Run `npm run lint` and `npm run format` before finishing a change.
- Comments explain why, not what.
