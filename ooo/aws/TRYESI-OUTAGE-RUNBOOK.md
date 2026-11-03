# tryesi.com outage runbook

When **tryesi.com** loads but **sign-in**, **vaults**, or **Dood sync** fail, the web tier (Vercel) is usually fine. The break is almost always **AWS us-east-2** boxes behind `auth.tryesi.com` and the OOO Core hosts.

## Stale DNS after stop/start (common)

`auth.tryesi.com` is an **A record** to an Elastic IP. If you **Stop** the auth EC2 without keeping the EIP attached, or DNS still points at an old IP, browsers hit the wrong host and login **times out** while Docker on the box is fine.

1. EC2 → **esi-supabase-test** → note **Public IPv4** (or attach an **Elastic IP**).
2. GoDaddy (or your DNS) → **auth** **A** record must match that IP.
3. `nslookup auth.tryesi.com` should match the instance/EIP before you retry Google sign-in.

After EIP attach, run `recover-tryesi-ec2.ps1` (compose may fail on retired `storage-main`; script falls back to `docker start`).

## Symptom map

| URL | Role | If it fails |
|-----|------|-------------|
| https://tryesi.com/ | Marketing + API routes on Vercel | Vercel / deploy train |
| https://auth.tryesi.com/auth/v1/health | GoTrue + Postgres gateway | EC2 `i-09370716d37d97e1f`, Docker at `/opt/esi-supabase` |
| https://ooo-esi-test.tryesi.com/health | Test Core | EC2 `i-07d891552d2367c67` |
| https://ooo-esi-main.tryesi.com/health | Prod Core | EC2 `i-0f57c4793fd829a0b` |

Common auth errors: connection timeout, **504 Gateway Timeout** (edge up, GoTrue container down), or intermittent success.

Public paths that work without auth: `/explore`, `/meet-doud`, `/yc/doud` (after deploy), `/api/rhino/setup/version`.

## Probe (no AWS keys)

```powershell
.\ooo\aws\probe-tryesi-health.ps1
node new/esi/scripts/verify-auth-tryesi-dns.mjs
```

## Recover EC2 + Docker (needs AWS CLI)

1. Authenticate: `aws sts get-caller-identity --region us-east-2`  
   If this fails, run `aws login` or `aws configure` with a user/role that can **StartInstances** and **SSM SendCommand**.

2. Run the recovery script:

```powershell
.\ooo\aws\recover-tryesi-ec2.ps1
```

This starts stopped instances, runs `docker compose up -d` on esi-supabase, and restarts OOO Core containers from ECR.

3. Re-probe until GoTrue health returns **200** with a JSON body.

## DNS drift after Stop/Start (common login timeout)

If instances were **stopped** without an **Elastic IP**, the public IPv4 changes on start. `auth.tryesi.com` must point at the **current** public IP of `i-09370716d37d97e1f`.

```powershell
aws ec2 describe-instances --region us-east-2 --instance-ids i-09370716d37d97e1f `
  --query "Reservations[0].Instances[0].PublicIpAddress" --output text
nslookup auth.tryesi.com
```

If the A record does not match, update **GoDaddy** (or attach an Elastic IP and point DNS at that EIP permanently).

Compose note: `docker compose up -d` may fail when `storage` / `storage-main` was retired; the recover script falls back to `docker start` on existing `esi-supabase-*` containers.

## Account suspension

If the AWS account is suspended or EC2 API returns **UnauthorizedOperation** everywhere, fix **billing / reactivation** in the AWS console before instance start will work. See `ooo/aws/support-reactivation-case.txt` for a support case draft.

## GitHub deploy to AWS (secondary)

`OOO Core deploy (AWS)` uses OIDC (`AWS_ROLE_TO_ASSUME`). A failed **AssumeRoleWithWebIdentity** does not stop Vercel, but it blocks automated Core restarts from CI. Fix IAM trust for `nanaabat/nana` after account recovery.

## YC reviewers

Use **https://tryesi.com/yc/doud** (no login). Full sign-in still requires healthy `auth.tryesi.com`.

### Public without sign-in (marketing / II.I read)

| Route | Surface |
| --- | --- |
| `/yc/doud` | YC reviewer hub (`hideSignIn` header) |
| `/explore/discover` | Doud Travel (Chronicle reels) |
| `/explore` | Douding feed (`scope=all`; following tab prompts welcome) |
| `/explore/search` | Public search |
| `/u/[handle]` and public vault slugs | Public profiles and vault pages |
| `/take-back-your-time` | Doud product story |
| `/meet-doud` | Live demo booking |
| `/api/rhino/setup/version` | Plugin version probe (not full install script) |
| `vault.tryesi.com/` (unsigned) | Rewrites to `/explore/discover` (preview, not Verse dock) |

### Still gated (sign-in or entitlements)

| Route | Why |
| --- | --- |
| `/workspace`, `/projects`, `/studio`, … | App routes in `proxy.ts` `APP_ROUTES` |
| `/projects?tab=verse` on tryesi.com | Vault Verse dock |
| `/api/rhino/setup?download=auto` | Paid beta handoff + session tokens |
| `/explore/line`, `/explore/create`, `/explore/activity`, profile settings | II.I write / inbox surfaces |
| `ii.tryesi.com/` unsigned | II.I front door → `/welcome` |
