#!/bin/bash
# Replaces the running container with a new image. Runs ON the EC2 instance:
# the GitHub Actions workflow sends it through SSM Run Command.
#
#   deploy.sh <image-uri>     e.g. 123456789012.dkr.ecr.eu-west-1.amazonaws.com/task-api:<sha>
#
# If the new container does not become healthy, the previous image is started
# again and the script fails, so the pipeline turns red.
set -euo pipefail

# SSM runs commands without HOME, which `docker login` needs.
export HOME="${HOME:-/root}"

IMAGE="${1:?usage: deploy.sh <image-uri>}"
NAME=task-api
# Overridable only so the script can be tested away from the instance.
ENV_FILE="${ENV_FILE:-/etc/task-api/prod.env}"
HOST_PORT="${HOST_PORT:-80}"

REGISTRY="${IMAGE%%/*}"
REGION="$(echo "$REGISTRY" | cut -d. -f4)"

run_container() {
  docker run -d --name "$NAME" --restart unless-stopped \
    -p "$HOST_PORT:3000" --env-file "$ENV_FILE" \
    --log-opt max-size=10m --log-opt max-file=3 \
    "$1"
}

wait_until_healthy() {
  for _ in $(seq 1 45); do
    status="$(docker inspect --format '{{.State.Health.Status}}' "$NAME" 2>/dev/null || echo missing)"
    [ "$status" = healthy ] && return 0
    sleep 2
  done
  return 1
}

# On the first deploy the instance may still be running its first-boot script
# (Docker install, settings file).
cloud-init status --wait > /dev/null 2>&1 || true
[ -f "$ENV_FILE" ] || { echo "Missing $ENV_FILE: the instance is not ready." >&2; exit 1; }

# The instance role gives access to ECR: no stored credentials.
aws ecr get-login-password --region "$REGION" |
  docker login --username AWS --password-stdin "$REGISTRY"

# Pull first, so the time without a running container is only the swap.
docker pull "$IMAGE"

PREVIOUS="$(docker inspect --format '{{.Config.Image}}' "$NAME" 2>/dev/null || true)"
docker rm -f "$NAME" >/dev/null 2>&1 || true

# `run_container` failing (not only an unhealthy container) must also roll back.
if run_container "$IMAGE" && wait_until_healthy; then
  echo "Deployed $IMAGE"
  # Frees disk: images no container uses. An older version stays available in ECR.
  docker image prune -af >/dev/null
  exit 0
fi

echo "New container did not start or is not healthy. Logs:" >&2
docker logs --tail 50 "$NAME" >&2 || true
docker rm -f "$NAME" >/dev/null 2>&1 || true

if [ -n "$PREVIOUS" ]; then
  echo "Rolling back to $PREVIOUS" >&2
  run_container "$PREVIOUS"
  wait_until_healthy || echo "The previous container is not healthy either." >&2
fi
exit 1
