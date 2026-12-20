# Task Management API

Take-home for the CHEQ Senior Fullstack Engineer role: a small Task Management API (NestJS), a React client, a Docker image, AWS infrastructure with Terraform and a GitHub Actions pipeline.

## Status

| Part | State |
|---|---|
| Backend API (NestJS 10) | Done: 3 endpoints, logging middleware, validation, 66 tests |
| React client | Done: task list, create form, health badge, 27 unit tests on the state logic |
| Dockerfile | Not started |
| Terraform (AWS EC2) | Not started |
| CI/CD (GitHub Actions) | Not started |
| Live URL | Not deployed yet |

This README describes what exists today and is updated with each change.

## Repository layout

```
backend/   NestJS 10 API (Jest, supertest)
client/    React + Vite + TypeScript + Redux Toolkit
docs/      backend-plan.md (design record), ai-notes.md (AI usage and corrections)
.claude/   AI-first setup: skills, reviewer agent, permissions
CLAUDE.md  project rules for AI assistants (also in backend/ and client/)
```

## Run the backend locally

Requirements: Node.js 20 or newer and npm.

```bash
cd backend
npm install
npm run start:dev      # http://localhost:3000, watches for changes
```

No configuration is needed in development: `backend/.env.development` is committed and has no secrets.

```bash
curl localhost:3000/health
# {"status":"ok","uptime":12.3}

curl -X POST localhost:3000/api/tasks -H 'content-type: application/json' -d '{"title":"Buy milk"}'
# {"id":"...","title":"Buy milk","createdAt":"2026-12-20T10:00:00.000Z"}

curl localhost:3000/api/tasks
```

## API

| Endpoint | Success | Errors |
|---|---|---|
| `GET /health` | 200 `{ status: "ok", uptime }` (seconds) | |
| `GET /api/tasks` | 200, array of tasks | |
| `POST /api/tasks` body `{ "title": "..." }` | 201, the created task | 400 title missing, empty, whitespace-only, not a string, longer than 200 characters, or unknown field. 409 a task with the same title already exists (case-insensitive) |

The task routes live under the global prefix `/api`, so the pages of the client (served by the same server in production) never clash with the API. `GET /health` is the exception and stays at the root: it is the public URL probed by monitoring and the load balancer.

A task is `{ id, title, createdAt }`; `createdAt` is an ISO 8601 date. Titles are trimmed. Every request is logged, including unknown paths (404), for example `POST /api/tasks 201 1ms`.

Storage is an in-memory store (allowed by the assignment) behind an asynchronous repository, so data is lost on restart and the service must run as a single instance.

## Run the backend tests

```bash
cd backend
npm test               # everything: unit + integration + e2e
npm run test:unit      # src/**/*.spec.ts
npm run test:int       # test/*.int-spec.ts
npm run test:e2e       # test/*.e2e-spec.ts (supertest over HTTP)
npm run test:cov       # everything with coverage; fails under 80%
npm run lint
```

66 tests (42 unit, 10 integration, 14 e2e). Coverage is 100% statements / 92.9% branches / 100% functions / 100% lines with `main.ts`, `*.module.ts` and `*.entity.ts` excluded (bootstrap and declarations without logic); without those exclusions it is 92.5% statements, 89.7% branches, 97.5% functions, 91.4% lines. Both are above the 80% required.

## Configuration

Environment variables, validated at startup (the app refuses to start if one is missing or invalid):

| Variable | Development (`.env.development`) | Production |
|---|---|---|
| `NODE_ENV` | `development` | `production` |
| `HOST` | `localhost` | `0.0.0.0` |
| `PORT` | `3000` | `3000` (inside the container) |
| `LOG_LEVELS` | `log,warn,error,debug,verbose` | `log,warn,error` |
| `CORS_ORIGIN` | `http://localhost:5173` | empty (CORS disabled) |
| `DB_LATENCY_MS` | `0` | `0` |

`.env.production` is never committed. `backend/.env.production.example` is the template; in production the values are injected at run time (for example `docker run --env-file`). In production there is no fallback to the development file, provided `NODE_ENV=production` is set (`npm run start:prod` and the Docker image set it): without it the app takes the development path.

```bash
cd backend
cp .env.production.example .env.production   # local only, git-ignored
npm run build && npm run start:prod
```

## Run the client locally

Requirements: Node.js 22.12 or newer (Vitest needs it; the `engines` field of `client/package.json` says so), and the backend running on port 3000 (see above).

```bash
cd client
npm install
npm run dev            # http://localhost:5173
```

The client calls relative URLs (`/api/tasks`, `/health`); in development the Vite dev server proxies them to `http://localhost:3000`, so no CORS setup is needed. It shows the task list (with loading, empty and error states with a Retry button), a form to add a task (client-side validation, and the API's 400 and 409 messages shown under the field), and a green/red badge for `GET /health`, checked on load and then 30 seconds after each previous check has finished, in the background (hover it to see the API uptime). The error under the form disappears as soon as you edit the title.

```bash
npm test               # 27 unit tests (Vitest): slice logic and title validation
npm run lint
npm run build          # type-check + production bundle in dist/
```

The client has no coverage threshold: the assignment asks for 80% on the backend only, so the client tests cover the state logic (reducers, thunks, validation) and nothing else.

## System Architecture

```
Controller  ->  Service  ->  TasksRepository  ->  DatabaseService (simulated DB)
 HTTP, DTOs     business      task queries          in-memory, async
                logic and
                domain errors
```

- The controller validates the request DTO, calls the service, maps entities to response DTOs and turns domain errors into HTTP errors (`DuplicateTaskTitleError` becomes 409). The service knows nothing about HTTP.
- `DatabaseService` is the only class that knows the data is in memory; it returns copies, can simulate latency, and inserts unique rows atomically (check and insert in one step, like a unique index) so concurrent requests cannot create duplicate titles. Replacing it with a real database touches that layer and, at most, the repository.
- The client is organized by feature (`features/tasks`, `features/health`), each with its API calls, Redux Toolkit slice, hook and components; a page composes the features, and one shared `fetch` wrapper is the only place that talks to the network. Styling is CSS Modules.
- Target deployment (not built yet): one AWS EC2 instance running the Docker container, provisioned with Terraform, the container's port 3000 published on port 80, deployed by GitHub Actions on push to `main`. The assignment requires AWS (EC2 or EKS).

### Scalability: what changes at 10x traffic

Today this runs on one instance with an in-memory store, which does not scale horizontally: each instance would hold its own tasks.

1. **Shared database first.** Replace `DatabaseService` with a real database (RDS PostgreSQL, or DynamoDB). This is the prerequisite for everything else and the main code change, thanks to the repository layer: the repository keeps its interface, and the unique-title rule that `DatabaseService.insertIfAbsent` enforces today becomes a unique index.
2. **Horizontal scaling.** An Application Load Balancer in front of an Auto Scaling group of instances (or ECS Fargate, or EKS for a larger system), scaling on CPU or request count. `GET /health` is the target-group health check.
3. **Reads.** A cache (ElastiCache Redis) in front of `GET /api/tasks` with invalidation on create, and pagination of `GET /api/tasks`.
4. **Edge.** Serve the static client from S3 behind CloudFront, so the API only handles API traffic.
5. **Protection.** Rate limiting (`@nestjs/throttler` and WAF), connection pooling to the database.
6. **Measure before and after.** Load tests, and the metrics from the observability section.

### Observability: how it would run in production

Not implemented in this exercise; the plan is:

- **Logs**: the request middleware already logs method, URL, status and duration. Move to structured JSON logs and ship them with the Docker `awslogs` driver (or the CloudWatch agent) to CloudWatch Logs, with retention and Logs Insights queries.
- **Metrics and alerts**: CloudWatch metrics (CPU, memory, ALB 5xx rate and latency percentiles) with alarms to SNS or PagerDuty, plus a synthetic check on `GET /health`.
- **Error tracking**: Sentry (or similar) in the Nest exception handling, with the release version so regressions are visible per deploy.
- **Tracing**: OpenTelemetry with AWS X-Ray, propagating a request id that also appears in the logs.

### AI utilization

This project is built AI-first with Claude Code. The setup lives in the repo: `CLAUDE.md` files with the architecture rules (root, `backend/`, `client/`), skills for backend tests (`write-backend-tests`), backend coverage (`check-backend-coverage`) and client tests (`write-client-tests`), a read-only `reviewer` agent, and a permissions file that denies reading secrets.

AI wrote the design (`docs/backend-plan.md`), the backend and its tests, and reviewed the result with the `reviewer` agent. Every correction is logged in [`docs/ai-notes.md`](docs/ai-notes.md). One example: the AI first built the configuration with TypeScript defaults files and a fallback to the development file for every environment. I rejected it because it did not follow the NestJS documentation, and while fixing it the flaw behind it showed up: a production start without `.env.production` would have silently run with development values (`HOST=localhost`, open CORS, debug logs). It now uses env files per environment, flat typed keys, and no fallback in production, so a missing variable stops the app at startup.
