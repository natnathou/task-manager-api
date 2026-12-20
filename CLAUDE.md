# CHEQ take-home: Task Management API

Monorepo for the CHEQ Senior Fullstack take-home (spec: `Backend Engineer Assignment @CHEQ  .pdf`).
Everything in this repo (code, docs, comments, commits) is written in English.

## Layout
- `backend/`: NestJS 10, Jest
- `client/`: React + Vite + TypeScript
- `infra/`: Terraform for AWS (planned)
- `.github/workflows/`: CI/CD on push to `main` (planned)
- `Dockerfile`: multi-stage build (planned)

## Decisions
These must be defensible in the technical interview. Keep code consistent with them.
- Cloud target is **AWS** (confirmed as a requirement by CHEQ: EC2 or EKS). We use a single **EC2** instance running the Docker container, with a security group opening SSH and the API port. Infra is provisioned with Terraform, never by hand in the console.
- Validation: `class-validator` + `ValidationPipe` with DTO classes.
- Storage is an **in-memory store, no real database** (allowed by the spec, keeps deployment simple). Data is lost on restart and is not shared between instances, so the service runs as a single instance; document this limit in the README.
- Data access sits behind an async repository (returns Promises) so the service can be unit-tested with a mock, and a real database can replace the store later without touching the service.
- Request logging is a hand-written middleware.
- No secrets in the repo. GitHub to AWS auth uses OIDC with an IAM role, never long-lived access keys.

## Commands
- Backend (`cd backend`): `npm run start:dev`, `npm test`, `npm run test:cov`, `npm run test:e2e`, `npm run lint`
- Client (`cd client`): `npm run dev`, `npm run build`, `npm run lint`

## Rules
- Coverage must stay at or above 80% (Jest). Unit tests mock the data layer and cover business logic.
- Every endpoint has DTO validation, correct status codes, a unit test and an e2e test.
- Keep it small: three endpoints, no over-engineering.
- When AI output had to be corrected, add a line to `docs/ai-notes.md` (feeds the README "AI Utilization" section).
