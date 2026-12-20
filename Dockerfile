# syntax=docker/dockerfile:1
#
# One image for the whole app: the NestJS API and the built React client,
# which the API serves (CLIENT_DIST_PATH=/app/client). Build from the repository
# root:  docker build -t task-api .

ARG NODE_VERSION=24

# 1. Client: type-check and bundle.
FROM node:${NODE_VERSION}-alpine AS client-build
WORKDIR /client
COPY client/package.json client/package-lock.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

# 2. Backend: compile TypeScript (needs the dev dependencies).
FROM node:${NODE_VERSION}-alpine AS backend-build
WORKDIR /backend
COPY backend/package.json backend/package-lock.json ./
RUN npm ci
COPY backend/ ./
RUN npm run build

# 3. Backend production dependencies only, so no dev tooling reaches the image.
FROM node:${NODE_VERSION}-alpine AS prod-deps
WORKDIR /backend
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

# 4. Runtime image.
FROM node:${NODE_VERSION}-alpine AS runtime
# The app takes its settings from the environment. NODE_ENV must be production
# so that no .env.development fallback is read; the other values are injected at
# run time (docker run --env-file), never stored in the image.
ENV NODE_ENV=production
WORKDIR /app
# Files stay owned by root and read-only for the app: the process cannot modify
# its own code.
COPY --from=prod-deps /backend/node_modules ./node_modules
COPY --from=backend-build /backend/dist ./dist
COPY --from=backend-build /backend/package.json ./package.json
COPY --from=client-build /client/dist ./client

# Do not run as root.
USER node
EXPOSE 3000

# Same endpoint as the load balancer and monitoring use. PORT comes from the
# run-time environment.
HEALTHCHECK --interval=10s --timeout=3s --start-period=15s --retries=3 \
  CMD wget -q -O /dev/null "http://127.0.0.1:${PORT:-3000}/health" || exit 1

CMD ["node", "dist/main"]
