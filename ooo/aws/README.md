# OOO Core on AWS (us-east-2)

Like-for-like Render replacement: one EC2 + EBS `/data` + Docker + Caddy per tier.

See [docs/deploy-ooo-core-aws.md](../docs/deploy-ooo-core-aws.md).

| Script | Purpose |
|--------|---------|
| `bootstrap-account.ps1` | ECR repos, security group, IAM instance profile |
| `launch-core.ps1` | Launch EC2 with user-data (Docker + Caddy + Core) |
| `user-data.sh` | Cloud-init for Amazon Linux 2023 |
| `caddy.Caddyfile.tmpl` | TLS reverse proxy template |

Region default: `us-east-2`.
