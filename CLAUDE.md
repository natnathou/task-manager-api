# CHEQ take-home: Task Management API

Monorepo for the CHEQ Senior Fullstack take-home (the assignment brief is a PDF kept on the developer's machine only: it belongs to the company, it is git-ignored and must never be committed or published).
Everything in this repo (code, docs, comments, commits) is written in English.

## Layout
- `backend/`: NestJS 10, Jest
- `client/`: React + Vite + TypeScript
- `infra/`: Terraform for AWS (EC2, security group, ECR, GitHub OIDC role)
- `.github/workflows/`: CI/CD on push to `main`
- `deploy/`: `deploy.sh`, run on the instance by the pipeline through SSM
- `Dockerfile`: multi-stage build, one image with the API and the built client

## Decisions
These must be defensible in the technical interview. Keep code consistent with them.
- Cloud target is **AWS** (confirmed as a requirement by CHEQ: EC2 or EKS). We use a single **EC2** instance running the Docker container, with a security group opening SSH and the API port. Infra is provisioned with Terraform, never by hand in the console.
- Validation: `class-validator` + `ValidationPipe` with DTO classes.
- Storage is an **in-memory store, no real database** (allowed by the spec, keeps deployment simple). Data is lost on restart and is not shared between instances, so the service runs as a single instance; document this limit in the README.
- Data access sits behind an async repository (returns Promises) so the service can be unit-tested with a mock, and a real database can replace the store later without touching the service.
- Request logging is a hand-written middleware.
- No secrets in the repo. GitHub to AWS auth uses OIDC with an IAM role, never long-lived access keys.
- Images go to **ECR**, tagged with the commit SHA only (immutable tags, no `latest`). Deployment is **SSM Run Command** running `deploy/deploy.sh` on the instance: no SSH key in GitHub. SSH stays open to one CIDR for debugging only.
- Terraform is applied from a developer machine (local state); the pipeline deploys the app, not the infrastructure. The workflow reads non-secret values from repository variables.

## Commands
- Backend (`cd backend`): `npm run start:dev`, `npm test` (all levels), `npm run test:unit`, `npm run test:int`, `npm run test:e2e`, `npm run test:cov` (all levels, 80% threshold), `npm run lint`
- Infra (`cd infra`): `terraform fmt -check`, `terraform validate`, `terraform plan`; `terraform apply` and `destroy` are run by the user only
- Docker (repository root): `docker build -t task-api .`, run with `--env-file` (see README, "Run with Docker")
- Client (`cd client`): `npm run dev` (needs the backend on port 3000), `npm test` (Vitest), `npm run build`, `npm run lint`

## Rules
- Coverage must stay at or above 80% (Jest). Unit tests mock the data layer and cover business logic.
- Every endpoint has DTO validation, correct status codes and an e2e test; branching logic and error paths also get unit tests (each behavior is tested once, at the lowest level that proves it).
- Keep it small: three endpoints, no over-engineering.
- The root `README.md` is a deliverable of the assignment and must always be up to date. Update it in the same change that alters setup, commands, configuration, endpoints, test counts or architecture. Describe only what exists: parts not built yet are marked as such in its Status table, never presented as done.
- When AI output had to be corrected, add a line to `docs/ai-notes.md` (feeds the README "AI Utilization" section).
