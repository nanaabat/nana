# Deploy OOO Core on AWS (us-east-2)

**Goal:** Run the same Docker Core as Render (`durable_single`, `/data` disk) on AWS beside Render, prove test, then flip ESI URLs. Do not dual-write vaults.

**Region:** `us-east-2` (Ohio)

Related: [deploy-ooo-core-render.md](deploy-ooo-core-render.md) · `new/esi/lib/config/ooo-hosts.ts`

---

## Target shape (like-for-like)

| Piece | Choice | Why |
|-------|--------|-----|
| Compute | 1× EC2 per tier (`t3.small`) | Matches Render single instance |
| Disk | EBS gp3 mounted at `/data` | Same contract as Render disk |
| Image | ECR + existing `ooo/Dockerfile` | No Core rewrite |
| TLS | Caddy on the box (Let's Encrypt) | No ALB cost for beta |
| Tiers | `ooo-esi-test` then `ooo-esi-main` | Same train as Render |

Do **not** use Fargate + local disk. Fargate needs EFS for persistence; that is Phase B2-style shared storage, not today's contract.

```mermaid
flowchart LR
  subgraph parallel [Parallel until cutover]
    RenderTest[ooo-esi-test.onrender.com]
    AwsTest[ooo-esi-test AWS EC2]
  end
  EsiTest[esi-test Vercel] -->|live today| RenderTest
  EsiTest -.->|flip after /health + Rhino| AwsTest
```

---

## One rule

**Only one live writer per tier.** Keep Render as the writer until AWS `/health` is green and you have copied `/data` (or accepted a clean test Core). Then point `ESI_OOO_CORE_URL` at AWS and stop writing to Render.

---

## Prerequisites

1. AWS account with console access in **us-east-2**
2. AWS CLI v2 installed and configured (`aws configure` or SSO)
3. Hostnames (same names as Render, on tryesi.com DNS you control):
   - `ooo-esi-test.tryesi.com` → test EC2 (stands in for `ooo-esi-test.onrender.com`)
   - `ooo-esi-main.tryesi.com` → main EC2 (stands in for `ooo-esi-main.onrender.com`)
   You cannot keep `*.onrender.com` on AWS; cutover flips ESI env + `ooo-hosts.ts` to these hosts.
4. Same `OOO_CORE_AUTH_SECRET` values as Vercel / Render for each tier

**Stand-up order:** provision **both** test and main on AWS in parallel while Render stays the live writer. Flip ESI URLs only when **both** AWS `/health` checks are green (and data copy is done if needed).

Bootstrap scripts live under `ooo/aws/`.

---

## Phase 0: one-time AWS plumbing

From repo root (PowerShell or bash), with credentials for us-east-2:

```bash
cd ooo/aws
# Creates ECR repos, IAM instance role, security group, key pair metadata helpers
./bootstrap-account.ps1   # Windows
# or: bash bootstrap-account.sh
```

Creates:

- ECR: `ooo-esi-test`, `ooo-esi-main`
- Security group: inbound `80`, `443`, `22` (lock SSH to your IP)
- IAM role: `ooo-core-ec2` (ECR pull + CloudWatch logs)

---

## Phase 1: build and push image (test)

```bash
cd ooo
aws ecr get-login-password --region us-east-2 \
  | docker login --username AWS --password-stdin <ACCOUNT_ID>.dkr.ecr.us-east-2.amazonaws.com

docker build -t ooo-esi-test .
docker tag ooo-esi-test:latest <ACCOUNT_ID>.dkr.ecr.us-east-2.amazonaws.com/ooo-esi-test:latest
docker push <ACCOUNT_ID>.dkr.ecr.us-east-2.amazonaws.com/ooo-esi-test:latest
```

Or use GitHub Action **`OOO Core deploy (AWS)`** (`.github/workflows/ooo-core-aws-deploy.yml`):

| Secret / var | Purpose |
|--------------|---------|
| `AWS_ROLE_TO_ASSUME` | Preferred OIDC role for ECR + SSM |
| or `AWS_ACCESS_KEY_ID` + `AWS_SECRET_ACCESS_KEY` | Fallback keys |
| `OOO_AWS_TEST_INSTANCE_ID` | EC2 id (e.g. from `ooo/aws/launch-out.json`) |
| `OOO_AWS_MAIN_INSTANCE_ID` | EC2 id for main |
| `AWS_REGION` (var, optional) | Default `us-east-2` |

Push to `staging`/`main` under `ooo/**` builds ECR and SSM-restarts the instance. Render deploy is **workflow_dispatch only** while Render stays warm for rollback.

---

## Phase 2: launch test EC2

```bash
cd ooo/aws
./launch-core.ps1 -Tier test -AuthSecret "<same as ESI_TEST_OOO_CORE_AUTH_SECRET>"
```

This:

1. Launches Amazon Linux 2023, `t3.small`
2. Attaches 8 GB gp3 volume at `/data`
3. Installs Docker + Caddy
4. Pulls ECR image and runs:

```text
ooo serve --port 8080 --data-dir /data
```

with env:

```env
OOO_DATA_DIR=/data
OOO_HA_PROFILE=durable_single
OOO_REQUIRE_DISK_WRITABLE=1
OOO_CORE_AUTH_SECRET=...
# Optional. Hosted default is 600 mutate req/min/user when auth secret is set. 0 = off.
# OOO_RATE_LIMIT_MUTATE_PER_MINUTE=600
```

5. Caddy reverse-proxies `https://<hostname>` → `127.0.0.1:8080`

Point DNS A record for the test hostname at the instance public IP. Wait for TLS.

Verify:

```bash
curl -sS https://ooo-test.tryesi.com/health
```

Expect `status: ok`, `disk_writable: true`, `ha_profile: "durable_single"`, `features.trace_persist`.

---

## Phase 3: optional data copy (if test vaults matter)

If esi-test already has valued chronicle data on Render:

1. Snapshot or tar `/data` from Render (shell / one-off backup)
2. Stop accepting writes on the old host for that tier (or accept drift)
3. Restore onto the AWS EBS mount
4. Restart the container

If test data is disposable, skip and start empty on AWS.

---

## Phase 4: flip esi-test only

Vercel **esi-test** (and staging env):

```env
ESI_OOO_CORE_URL=https://ooo-test.tryesi.com
NEXT_PUBLIC_ESI_OOO_CORE_URL=https://ooo-test.tryesi.com
```

Redeploy. Signed-in:

```text
GET /api/ooo/session → ooo_endpoint is the AWS hostname
```

Rhino: OooConnect without local `cargo serve`. Keep Render test warm 3–7 days for rollback (do not write to both).

Update `new/esi/lib/config/ooo-hosts.ts` + unit test when AWS is the canonical primary (same PR series as the env flip).

---

## Phase 5: main (after test is proven)

Repeat Phase 1–4 for `ooo-esi-main` / `ooo.tryesi.com`, wire **p4x2q8** then tryesi via Promote train. Never point tryesi at the test Core.

---

## CI (target)

| Branch | Action |
|--------|--------|
| `staging` | Build → push ECR `ooo-esi-test` → SSH/SSM restart container on test EC2 → `/health` gate |
| `main` | Same for main; require test `/health` green first (same gate as Render) |

Keep Render workflow until AWS is primary; then mark Render deploy manual-only (same pattern as Fly today).

---

## Cost (approx, us-east-2)

| Item | Monthly |
|------|---------|
| 2× t3.small | ~$30 |
| 2× 8 GB gp3 | ~$1.60 |
| ECR storage | low |
| Data transfer | variable |
| **Total** | **~$32–40** (no ALB) |

Leaner: `t3.micro` if CPU stays fine under Rhino load.

---

## Rollback

1. Point `ESI_OOO_CORE_URL` back to `*.onrender.com`
2. Redeploy Vercel
3. Confirm session `ooo_endpoint` and `/health` on Render

Do not merge AWS and Render `/data` after both have written.

---

## Checklist

- [ ] AWS CLI configured for us-east-2
- [ ] ECR repos + SG + IAM role
- [ ] Test EC2 `/health` green over HTTPS
- [ ] esi-test env flipped; Rhino OooConnect OK
- [ ] Ops: keep Render test as rollback
- [ ] Main EC2 + p4x2q8 flip
- [ ] Update `ooo-hosts.ts` + docs + CI
- [ ] Decommission Render services when stable
