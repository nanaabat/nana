#!/usr/bin/env bash
# cloud-init for OOO Core EC2 (Amazon Linux 2023)
# Tokens replaced by launch-core.ps1:
#   __ECR_IMAGE__  __OOO_CORE_AUTH_SECRET__  __CORE_HOSTNAME__  __AWS_REGION__

set -euo pipefail

dnf update -y
dnf install -y docker curl
systemctl enable --now docker

# Caddy (TLS) - official yum repo
dnf install -y 'dnf-command(copr)' || true
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/cfg/setup/bash.rpm.sh' | bash
dnf install -y caddy

# Attach / format data volume (nvme1n1 or xvdf depending on instance)
DATA_DEV=""
for cand in /dev/nvme1n1 /dev/xvdf /dev/sdf; do
  if [ -b "$cand" ]; then DATA_DEV="$cand"; break; fi
done

if [ -n "$DATA_DEV" ]; then
  if ! blkid "$DATA_DEV" >/dev/null 2>&1; then
    mkfs.xfs "$DATA_DEV"
  fi
  mkdir -p /data
  UUID=$(blkid -s UUID -o value "$DATA_DEV")
  if ! grep -q "$UUID" /etc/fstab; then
    echo "UUID=$UUID /data xfs defaults,nofail 0 2" >> /etc/fstab
  fi
  mount -a
else
  mkdir -p /data
fi
chown -R 65534:65534 /data

# ECR login + pull
REGION="__AWS_REGION__"
ACCOUNT_ID=$(curl -s http://169.254.169.254/latest/meta-data/identity-credentials/ec2/info | sed -n 's/.*"AccountId"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' || true)
if [ -z "${ACCOUNT_ID:-}" ]; then
  TOKEN=$(curl -sX PUT "http://169.254.169.254/latest/api/token" -H "X-aws-ec2-metadata-token-ttl-seconds: 21600")
  ACCOUNT_ID=$(curl -s -H "X-aws-ec2-metadata-token: $TOKEN" http://169.254.169.254/latest/dynamic/instance-identity/document | sed -n 's/.*"accountId"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p')
fi

aws ecr get-login-password --region "$REGION" \
  | docker login --username AWS --password-stdin "${ACCOUNT_ID}.dkr.ecr.${REGION}.amazonaws.com"

IMAGE="__ECR_IMAGE__"
docker pull "$IMAGE"

docker rm -f ooo-core 2>/dev/null || true
docker run -d --name ooo-core --restart unless-stopped \
  -p 127.0.0.1:8080:8080 \
  -v /data:/data \
  -e OOO_DATA_DIR=/data \
  -e OOO_HA_PROFILE=durable_single \
  -e OOO_REQUIRE_DISK_WRITABLE=1 \
  -e OOO_CORE_AUTH_SECRET="__OOO_CORE_AUTH_SECRET__" \
  "$IMAGE"

HOSTNAME="__CORE_HOSTNAME__"
cat >/etc/caddy/Caddyfile <<EOF
${HOSTNAME} {
  reverse_proxy 127.0.0.1:8080
}
EOF

systemctl enable --now caddy
systemctl reload caddy || systemctl restart caddy
