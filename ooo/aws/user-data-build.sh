#!/usr/bin/env bash
# cloud-init: build OOO Core image on the instance (no local Docker Desktop).
# Tokens: __S3_SOURCE_TAR__ __AWS_REGION__ __ECR_IMAGE__ __OOO_CORE_AUTH_SECRET__ __CORE_HOSTNAME__

set -euo pipefail
exec > >(tee -a /var/log/ooo-setup.log) 2>&1
echo "ooo-setup start $(date -u +%Y-%m-%dT%H:%M:%SZ)"

dnf update -y
# AL2023 ships curl-minimal; do NOT install curl (package conflict aborts the script).
dnf install -y docker git tar
systemctl enable --now docker

# Free-tier micros need swap for Rust release builds
if [ ! -f /swapfile ]; then
  fallocate -l 4G /swapfile || dd if=/dev/zero of=/swapfile bs=1M count=4096
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  grep -q '/swapfile' /etc/fstab || echo '/swapfile swap swap defaults 0 0' >> /etc/fstab
fi

REGION="__AWS_REGION__"
ECR_IMAGE="__ECR_IMAGE__"
S3_TAR="__S3_SOURCE_TAR__"
HOSTNAME="__CORE_HOSTNAME__"

# Data volume
DATA_DEV=""
for cand in /dev/nvme1n1 /dev/xvdf /dev/sdf; do
  if [ -b "$cand" ]; then DATA_DEV="$cand"; break; fi
done
mkdir -p /data
if [ -n "$DATA_DEV" ]; then
  if ! blkid "$DATA_DEV" >/dev/null 2>&1; then
    mkfs.xfs "$DATA_DEV"
  fi
  UUID=$(blkid -s UUID -o value "$DATA_DEV")
  if ! grep -q "$UUID" /etc/fstab; then
    echo "UUID=$UUID /data xfs defaults,nofail 0 2" >> /etc/fstab
  fi
  mount -a || mount "$DATA_DEV" /data
fi
chown -R 65534:65534 /data

# Build context from S3
mkdir -p /opt/ooo-build
cd /opt/ooo-build
aws s3 cp "$S3_TAR" ooo-src.tar.gz --region "$REGION"
tar -xzf ooo-src.tar.gz
# tarball root should be the ooo/ docker context (Dockerfile at top)
docker build -t ooo-core:local .

# Push to ECR (best-effort; local tag is enough to run)
TOKEN=$(curl -sX PUT "http://169.254.169.254/latest/api/token" -H "X-aws-ec2-metadata-token-ttl-seconds: 21600")
ACCOUNT_ID=$(curl -s -H "X-aws-ec2-metadata-token: $TOKEN" http://169.254.169.254/latest/dynamic/instance-identity/document | sed -n 's/.*"accountId"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p')
aws ecr get-login-password --region "$REGION" \
  | docker login --username AWS --password-stdin "${ACCOUNT_ID}.dkr.ecr.${REGION}.amazonaws.com"
docker tag ooo-core:local "$ECR_IMAGE"
docker push "$ECR_IMAGE" || true

docker rm -f ooo-core 2>/dev/null || true
docker run -d --name ooo-core --restart unless-stopped \
  -p 127.0.0.1:8080:8080 \
  -v /data:/data \
  -e OOO_DATA_DIR=/data \
  -e OOO_HA_PROFILE=durable_single \
  -e OOO_REQUIRE_DISK_WRITABLE=1 \
  -e OOO_CORE_AUTH_SECRET="__OOO_CORE_AUTH_SECRET__" \
  ooo-core:local

# Caddy TLS (curl-minimal is enough for the installer script)
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/cfg/setup/bash.rpm.sh' | bash
dnf install -y caddy
cat >/etc/caddy/Caddyfile <<EOF
${HOSTNAME} {
  reverse_proxy 127.0.0.1:8080
}
EOF
systemctl enable --now caddy
systemctl reload caddy || systemctl restart caddy

echo "ooo-setup done $(date -u +%Y-%m-%dT%H:%M:%SZ)"
curl -sfS http://127.0.0.1:8080/health || echo "WARN: local /health failed"
