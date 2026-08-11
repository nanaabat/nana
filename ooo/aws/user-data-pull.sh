#!/usr/bin/env bash
# cloud-init: pull OOO Core from ECR and serve behind Caddy (Docker).
# Tokens: __AWS_REGION__ __ECR_IMAGE__ __OOO_CORE_AUTH_SECRET_B64__ __CORE_HOSTNAME__

set -euo pipefail
exec > >(tee -a /var/log/ooo-setup.log) 2>&1
echo "ooo-setup-pull start $(date -u +%Y-%m-%dT%H:%M:%SZ)"

dnf update -y
# AL2023 ships curl-minimal; do NOT install the curl package (conflicts).
dnf install -y docker tar
systemctl enable --now docker

if [ ! -f /swapfile ]; then
  fallocate -l 2G /swapfile || dd if=/dev/zero of=/swapfile bs=1M count=2048
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  grep -q '/swapfile' /etc/fstab || echo '/swapfile swap swap defaults 0 0' >> /etc/fstab
fi

REGION="__AWS_REGION__"
ECR_IMAGE="__ECR_IMAGE__"
HOSTNAME="__CORE_HOSTNAME__"
echo '__OOO_CORE_AUTH_SECRET_B64__' | base64 -d > /root/ooo-core-auth-secret
chmod 600 /root/ooo-core-auth-secret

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

TOKEN=$(curl -sX PUT "http://169.254.169.254/latest/api/token" -H "X-aws-ec2-metadata-token-ttl-seconds: 21600")
ACCOUNT_ID=$(curl -s -H "X-aws-ec2-metadata-token: $TOKEN" http://169.254.169.254/latest/dynamic/instance-identity/document | sed -n 's/.*"accountId"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p')
aws ecr get-login-password --region "$REGION" \
  | docker login --username AWS --password-stdin "${ACCOUNT_ID}.dkr.ecr.${REGION}.amazonaws.com"

docker pull "$ECR_IMAGE"
docker rm -f ooo-core 2>/dev/null || true
docker run -d --name ooo-core --restart unless-stopped \
  -p 127.0.0.1:8080:8080 \
  -v /data:/data \
  -e "OOO_DATA_DIR=/data" \
  -e "OOO_HA_PROFILE=durable_single" \
  -e "OOO_REQUIRE_DISK_WRITABLE=1" \
  -e "OOO_CORE_AUTH_SECRET=$(cat /root/ooo-core-auth-secret)" \
  "$ECR_IMAGE"

# Prove Core is up before TLS (local only)
for i in 1 2 3 4 5 6 7 8 9 10; do
  if curl -sfS http://127.0.0.1:8080/health >/dev/null; then
    echo "local /health ok"
    break
  fi
  sleep 2
done
curl -sfS http://127.0.0.1:8080/health || echo "WARN: local /health failed"

# Caddy via Docker (AL2023 has no caddy RPM). Host network for :80/:443.
mkdir -p /etc/caddy
cat >/etc/caddy/Caddyfile <<EOF
${HOSTNAME} {
  reverse_proxy 127.0.0.1:8080
}
EOF
docker pull caddy:2
docker rm -f caddy 2>/dev/null || true
docker run -d --name caddy --restart unless-stopped --network host \
  -v /etc/caddy/Caddyfile:/etc/caddy/Caddyfile \
  -v caddy_data:/data \
  -v caddy_config:/config \
  caddy:2

echo "ooo-setup-pull done $(date -u +%Y-%m-%dT%H:%M:%SZ)"
