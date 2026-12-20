# Task Management API

Take-home for the CHEQ Senior Fullstack Engineer role: a small Task Management API (NestJS), a React client, a Docker image, AWS infrastructure with Terraform and a GitHub Actions pipeline.

## Status

| Part | State |
|---|---|
| Backend API (NestJS 10) | Done: 3 endpoints, logging middleware, validation, serves the built client, 74 tests |
| React client | Done: task list, create form, health badge, 27 unit tests on the state logic |
| Dockerfile | Done: multi-stage, one image with the API and the built client, non-root, health check |
| Terraform (AWS EC2) | Written in `infra/`; `fmt`, `validate` and `plan` pass. Applied except the EC2 instance, which AWS refuses until the account is verified |
| CI/CD (GitHub Actions) | Written in `.github/workflows/deploy.yml`; `actionlint` passes. Has not run yet (needs the repository on GitHub and the AWS resources). The deploy script was tested locally against Docker with AWS simulated |
| Live URL | Not deployed yet |
| Public repository | Not pushed yet |

This README describes what exists today and is updated with each change.

## Repository layout

```
backend/   NestJS 10 API (Jest, supertest)
client/    React + Vite + TypeScript + Redux Toolkit
Dockerfile multi-stage image (API + built client)
infra/     Terraform for AWS: EC2, security group, ECR, GitHub OIDC role
deploy/    deploy.sh, run on the instance by the pipeline (through SSM)
.github/   GitHub Actions workflow (test, build, deploy)
docs/      backend-plan.md and deploy-plan.md (design records), ai-notes.md (AI usage and corrections)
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

74 tests (46 unit, 10 integration, 18 e2e). Coverage is 100% statements / 93.1% branches / 100% functions / 100% lines with `main.ts`, `*.module.ts` and `*.entity.ts` excluded (bootstrap and declarations without logic); without those exclusions it is 93.1% statements, 90.0% branches, 97.6% functions, 92.2% lines. Both are above the 80% required.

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
| `CLIENT_DIST_PATH` | empty (Vite serves the client) | `/app/client`: folder of the built client, served by the API (empty disables it) |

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

## Run with Docker

One image contains the API and the built client (the API serves it), so there is one process and one port. Build from the repository root:

```bash
docker build -t task-api .
# Production values come from a file at run time; none is baked into the image.
grep -v '^#' backend/.env.production.example | grep -v '^$' > prod.env
docker run -d --name task-api -p 8080:3000 --env-file prod.env task-api
curl localhost:8080/health      # {"status":"ok","uptime":...}
open http://localhost:8080      # the client
```

The image is built in four stages (client build, backend build, production dependencies only, runtime), runs as the non-root `node` user, sets `NODE_ENV=production`, contains no `.env*` file (`.dockerignore`) and has a `HEALTHCHECK` on `/health`. The container refuses to start if a variable is missing. Size: about 300 MB. On the server the container publishes port 80 (`-p 80:3000`).

## Deploy to AWS

Everything is code: the infrastructure is Terraform (`infra/`), the deployment is a GitHub Actions workflow. Nothing is created by hand in the AWS console.

**What Terraform creates:** an ECR repository (immutable tags, image scanning, keeps the last 10 images); one EC2 instance (Amazon Linux 2023, Docker installed at first boot, IMDSv2 only, encrypted disk) with an Elastic IP; a security group that opens SSH (22) to one CIDR you choose and HTTP (80) to the world; an instance role that lets SSM run commands on it and lets it pull from ECR; and a GitHub OIDC provider with an IAM role that only workflows of your repository running on `main` can assume, limited to pushing to this ECR repository and running one command document on this instance. The production settings written on the instance come from `backend/.env.production.example` (single source of truth).

**First deployment**

1. Requirements: an AWS account with credentials configured in your terminal, [Terraform](https://developer.hashicorp.com/terraform/install) 1.6 or newer, and the code in a GitHub repository.
2. Create the infrastructure:

   ```bash
   cd infra
   cp terraform.tfvars.example terraform.tfvars   # set github_repository, ssh_cidr (your IP/32), ssh_public_key
   terraform init
   terraform apply
   ```

3. In the GitHub repository, under Settings, Secrets and variables, Actions, Variables, create these five **variables** (none is a secret) from `terraform output`: `AWS_REGION` (`aws_region`), `AWS_ROLE_ARN` (`github_actions_role_arn`), `ECR_REPOSITORY` (`ecr_repository`), `EC2_INSTANCE_ID` (`instance_id`), `APP_URL` (`app_url`).
4. Push to `main`. The workflow runs, and the deploy job ends with a smoke test on `GET <APP_URL>/health`.
5. Stop the cost when the evaluation is over: `terraform destroy`.

**The pipeline** (`.github/workflows/deploy.yml`, on every push to `main`, never two deploys at once):

1. `test`: backend lint and all tests with the 80% coverage threshold; client lint, tests and build.
2. `deploy` (only if `test` passes): authenticates to AWS with OIDC (no stored key), builds the image tagged with the commit SHA and pushes it to ECR (skipped if that SHA is already there, since tags are immutable, so a re-run or a rollback reuses it), waits until the instance is online in SSM (right after `terraform apply` it can take a couple of minutes), and runs `deploy/deploy.sh` on the instance through SSM. The script pulls the image, replaces the container and waits for its health check; if the new container is not healthy it starts the previous image again and fails, so the pipeline turns red. Finally the workflow calls `GET /health` on the live URL.

To roll back, re-run the workflow on an older commit: its image is still in ECR under its SHA (the last 10 are kept) and is reused, not rebuilt. If you ever replace the instance (for example by changing `backend/.env.production.example`, which replaces it on purpose), update the `EC2_INSTANCE_ID` variable from `terraform output`; a newer Amazon Linux image alone never replaces it (`ignore_changes` on the AMI).

**Limits, on purpose:** a single instance (a few seconds without a container at each deploy, and the in-memory data is lost, see the scalability section); HTTP only, no TLS (the next step would be an ALB with an ACM certificate, or CloudFront); Terraform state is local to the machine that ran `apply`; SSH is open to one CIDR for debugging, deployments never use it.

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
- Deployment: one AWS EC2 instance running the Docker container (port 3000 published on 80), provisioned with Terraform. A push to `main` runs the tests, builds the image, pushes it to ECR and replaces the container through SSM Run Command (see "Deploy to AWS"). The assignment requires AWS (EC2 or EKS).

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
