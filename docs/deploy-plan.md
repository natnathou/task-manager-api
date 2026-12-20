# Plan: Docker, AWS infrastructure and CI/CD

Status: written on 2026-12-20; the code is in place (see below for what was verified and what was not), nothing has run against AWS or GitHub yet. Covers Phase 3 of the assignment (Dockerfile, Terraform on AWS, GitHub Actions) and what is left of Phase 4 (README, live URL, public repository).

## Goal

A push to `main` runs the tests, builds one Docker image (API + built client), pushes it to ECR and redeploys the container on a single EC2 instance. `GET http://<elastic-ip>/health` answers 200. No long-lived secret anywhere.

```
push to main
   |
   v
GitHub Actions
  job test:   backend lint + tests (80%), client lint + tests + build
  job deploy: (needs test) OIDC -> build image -> push to ECR -> SSM Run Command -> smoke test /health
                                                        |
                                              EC2 (Docker, port 80 -> 3000)
                                              pulls the image from ECR
```

## Decisions (to defend in the interview)

| Topic | Decision | Why |
|---|---|---|
| Compute | One EC2 instance with Docker | Required by CHEQ (EC2 or EKS); single instance matches the in-memory store |
| Image | One image: NestJS API + the built client served by `@nestjs/serve-static` | One deployable, one port, no CORS in production, no S3/CloudFront to manage |
| Registry | ECR | Same AWS account, IAM-based access, no extra credentials |
| GitHub to AWS | OIDC with an IAM role limited to this repository and the `main` branch | No access keys stored in GitHub |
| Deploy command | SSM Run Command | No SSH key in GitHub, no port opened for the pipeline, every command audited by AWS |
| IaC | Terraform, applied from the developer's machine, local state | Simplest; the pipeline deploys the app, not the infrastructure |
| Port | Container 3000 published on host 80 | Matches `backend/CLAUDE.md` |
| Region / size | Variables; defaults `eu-west-1`, `t3.micro` (x86, same architecture as the GitHub runners, so no multi-arch build) | Cheap, free-tier eligible in most accounts |
| TLS | None (HTTP only) | Out of scope for the take-home; the README names ALB + ACM or CloudFront as the next step |

## Part 1: serve the client from the API (backend)

- Add `@nestjs/serve-static` (the 4.x line, which supports Nest 10; check the peer dependency when installing).
- New config key `CLIENT_DIST_PATH` (`ConfigKey` enum, `EnvironmentVariables`, `.env.development`, `.env.production.example`): absolute path of the built client. **Empty disables static serving**, like `CORS_ORIGIN`; it is empty in development (Vite serves the client there) and `/app/client` in the image.
- Register `ServeStaticModule.forRootAsync` (reads `ConfigService`, no `process.env`), excluding `/api` and `/health` so API errors stay JSON 404s and never turn into `index.html`.
- Tests: an e2e test that points `CLIENT_DIST_PATH` at a temporary folder with an `index.html` and checks `GET /` returns it, `GET /api/unknown` is a JSON 404 and `/health` still answers. Config validation tests for the new key. The request logger already logs static requests (mounted with `app.use`).
- Update `backend/CLAUDE.md` (config list, structure) and the README configuration table.

## Part 2: Dockerfile (root) and `.dockerignore`

Multi-stage, build context is the repository root:

1. `client-build` (`node:24-alpine`): `npm ci`, `npm run build` in `client/`.
2. `backend-build`: `npm ci`, `npm run build` in `backend/`.
3. `prod-deps`: `npm ci --omit=dev` in `backend/`, so dev dependencies never reach the final image.
4. `runtime` (`node:24-alpine`): copy `backend/dist`, the production `node_modules` and `client/dist` (to `/app/client`); `ENV NODE_ENV=production`; run as the non-root `node` user; `EXPOSE 3000`; `HEALTHCHECK` on `/health` (busybox `wget`); `CMD ["node", "dist/main"]`.

`.dockerignore`: `**/node_modules`, `**/dist`, `**/coverage`, `.git`, `.github`, `infra`, `docs`, `.claude`, `**/.env*` (production values are injected at run time, never baked in), `*.md`.

Verification (if Docker is installed locally; check `docker --version` first): build, run with `--env-file` built from `.env.production.example`, then `curl` `/health`, `/api/tasks`, `/` (the client), check the container runs as non-root, `docker run --rm <image> ls -a /app` shows no `.env*`, and note the image size. Remove the test container and image afterwards.

## Part 3: Terraform (`infra/`)

Files: `versions.tf`, `variables.tf`, `main.tf` (or split by concern: `network.tf`, `compute.tf`, `ecr.tf`, `iam.tf`, `github-oidc.tf`), `outputs.tf`, `README` notes in the root README. `terraform.tfvars` and state are git-ignored; `terraform.tfvars.example` is committed.

Resources:
- **ECR repository** with scan on push and a lifecycle policy that keeps the last 10 images.
- **Security group** on the default VPC: SSH (22) from `var.ssh_cidr` only (required variable, no `0.0.0.0/0` default), HTTP (80) from anywhere, all egress.
- **EC2 instance**: Amazon Linux 2023 (AMI from the public SSM parameter, not hard-coded), IMDSv2 required, encrypted root volume, instance profile, key pair created from `var.ssh_public_key` (a public key is not a secret). `user_data` installs and enables Docker and writes `/etc/task-api/prod.env` with the non-secret production values (`NODE_ENV`, `HOST=0.0.0.0`, `PORT=3000`, `LOG_LEVELS`, `CORS_ORIGIN=`, `DB_LATENCY_MS=0`, `CLIENT_DIST_PATH=/app/client`).
- **Elastic IP** so the live URL survives a stop/start.
- **Instance role**: `AmazonSSMManagedInstanceCore` (SSM agent) and read-only ECR access (pull images).
- **GitHub OIDC**: the identity provider for `token.actions.githubusercontent.com` and a role whose trust policy only accepts `repo:<var.github_repository>:ref:refs/heads/main`. Its permissions are limited to: push to this ECR repository, `ssm:SendCommand` on this instance with the `AWS-RunShellScript` document, and reading command results. If the account already has the GitHub OIDC provider, a variable turns off its creation (only one is allowed per account).
- **Outputs**: public IP, ECR repository URL, instance ID, GitHub role ARN.

Verification: `terraform fmt -check`, `terraform init`, `terraform validate` run here. `terraform plan` needs AWS credentials: if none are configured on this machine, the plan is run by the user. `terraform apply` is always run by the user (settings ask before it).

## Part 4: deploy script and GitHub Actions workflow

`deploy/deploy.sh` (versioned with the app): takes the image URI, logs in to ECR with the instance role, pulls the image, replaces the container (`docker rm -f`, then `docker run -d --name task-api --restart unless-stopped -p 80:3000 --env-file /etc/task-api/prod.env` with log rotation `--log-opt max-size=10m --log-opt max-file=3`), then prunes old images. The workflow sends it through SSM (base64 in the command to avoid quoting problems; fall back to installing it with `user_data` if that proves awkward). A swap means a few seconds of downtime, which is a documented limit of the single instance.

`.github/workflows/deploy.yml`, trigger `push` on `main` (plus `workflow_dispatch`), `concurrency` group so two deploys never overlap, default permissions `contents: read`:

1. **test**: Node 24 with npm cache; backend `npm ci`, `npm run lint`, `npm run test:cov` (fails under 80%); client `npm ci`, `npm run lint`, `npm test`, `npm run build`.
2. **deploy** (`needs: test`, `permissions: id-token: write`): `aws-actions/configure-aws-credentials` with the role ARN, ECR login, `docker build` tagged with the commit SHA only (immutable ECR tags, so no `latest`), push, `aws ssm send-command` with the deploy script, wait for it, then a **smoke test**: `curl --retry` on `http://<elastic-ip>/health` from the runner; the workflow fails if it never answers 200.

Repository **variables** (not secrets, none of them is sensitive), filled from the Terraform outputs: `AWS_REGION`, `AWS_ROLE_ARN`, `ECR_REPOSITORY`, `EC2_INSTANCE_ID`, `APP_URL`. Third-party actions pinned to a major version.

Rollback: re-run the workflow on an older commit, since every image is tagged with its SHA.

## Part 5: documentation

- Root `README.md`: Status table (Dockerfile, Terraform, CI/CD, live URL), Docker run instructions, a "Deploy" section (prerequisites, `terraform apply`, the GitHub variables, first deploy, `terraform destroy` to stop the cost), the live URL, the limits (single instance, HTTP only, local Terraform state, a few seconds of downtime per deploy), and "Target deployment (not built yet)" replaced by what exists. Refresh "AI Utilization".
- Root `CLAUDE.md`: layout (`deploy/`, `infra/`, `.github/`), commands for Docker and Terraform.
- `docs/ai-notes.md`: one line for every AI output corrected during this phase.
- Remove the empty `.claude/skills/deploy-check` folder if it still exists.

## Verified so far

- Part 1: 74 backend tests pass, a mutation (removing the `/api` exclusion) is caught.
- Part 2: image built and run locally with the production environment: client and API served, non-root user, no `.env*` in the image, no dev dependencies, health check `healthy`, refuses to start without configuration. About 300 MB.
- Part 3: `terraform fmt -check` and `terraform validate` pass (run with the official Terraform image, since Terraform is not installed locally). `terraform plan` needs AWS credentials. Provider lock file committed for darwin and linux, amd64 and arm64.
- Part 4 (after the review fixes: SHA already in ECR is reused, wait for SSM, cloud-init wait, rollback health check): `actionlint` and `shellcheck` pass; `deploy.sh` was run against local Docker with `aws` and `docker pull` simulated: a healthy deploy, and a failed deploy that rolls back to the previous image and exits 1. The SSM call and the OIDC login can only be proven by a real run.

## Order of work and checks

1. Part 1 (serve-static), with backend tests, lint and coverage.
2. Part 2 (Docker), checked locally if Docker is available.
3. Part 3 (Terraform), `fmt` / `validate`.
4. Part 4 (script and workflow); the YAML is parsed and read carefully, but it cannot truly run before the first push.
5. `reviewer` agent on everything (infra and CI included), then fixes.
6. README and notes, then commit (message shown first, no `Co-Authored-By`).
7. **User actions, in this order**: create the public GitHub repository and add it as a remote; `terraform apply`; set the GitHub repository variables from the outputs; push to `main`; check the pipeline and `GET /health` on the live URL; put the URL in the README.

## What I need from the user

- An AWS account with credentials usable from the terminal (AWS CLI configured or SSO), the region to use, and Terraform and Docker installed locally (to check at the start of Parts 2 and 3).
- The GitHub `owner/repository` name (it goes in the OIDC trust policy).
- The public IP to allow for SSH (a `/32`), and an SSH public key.
- Awareness of the cost: about one small instance and one Elastic IP; `terraform destroy` removes everything after the evaluation.

## Risks

- The pipeline and the OIDC trust policy cannot be fully proven before the first real push; the first run may need one or two fixes.
- The instance has no TLS and no auto-recovery: a crashed instance means downtime and lost data (in-memory store).
- The OIDC provider may already exist in the account (handled by a variable).
- Docker image builds on Apple Silicon produce an arm image locally; the pipeline builds on amd64, which matches `t3.micro`.
