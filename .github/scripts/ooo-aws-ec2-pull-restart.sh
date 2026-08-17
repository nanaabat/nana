#!/usr/bin/env bash
# Runs on the Core EC2 via SSM. Env: AWS_REGION, ECR_IMAGE
set -euo pipefail
REGION="${AWS_REGION:?}"
IMAGE="${ECR_IMAGE:?}"
REGISTRY="${IMAGE%%/*}"
aws ecr get-login-password --region "$REGION" \
  | docker login --username AWS --password-stdin "$REGISTRY"
docker pull "$IMAGE"
docker rm -f ooo-core 2>/dev/null || true
docker run -d --name ooo-core --restart unless-stopped \
  -p 127.0.0.1:8080:8080 \
  -v /data:/data \
  -e OOO_DATA_DIR=/data \
  -e OOO_HA_PROFILE=durable_single \
  -e OOO_REQUIRE_DISK_WRITABLE=1 \
  -e "OOO_CORE_AUTH_SECRET=$(cat /root/ooo-core-auth-secret)" \
  "$IMAGE"
for i in $(seq 1 24); do
  if curl -sfS http://127.0.0.1:8080/health >/dev/null; then
    curl -sfS http://127.0.0.1:8080/health
    echo
    exit 0
  fi
  sleep 5
done
echo "local /health failed after pull" >&2
exit 1
