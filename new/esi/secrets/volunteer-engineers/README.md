# Volunteer engineers (private list)

Roster file for complimentary **Pro Beta** seats tagged `product=volunteer_engineer`.
These people are **not** Staff and must **not** be added to `ESI_ADMIN_EMAILS` or `/admin/access`.

## Maintain the list

1. Copy `emails.example.txt` → `emails.txt` (gitignored).
2. One email per line. `#` comments allowed.
3. Grant on AWS:

```bash
cd new/esi
node scripts/apply-aws-volunteer-engineer-grants.mjs --also-main
```

Or per host with service-role env:

```bash
node scripts/grant-volunteer-engineer-seat.mjs --email=dev@example.com --days=365
```

## Count

```sql
select count(*) from user_subscriptions
where status in ('active','trialing')
  and product = 'volunteer_engineer'
  and coalesce(nullif(trim(stripe_subscription_id),''),'') = '';
```

## GitHub write (manual)

App grants do not give git push. Org owner: GitHub → `nanaabat/nana` → Settings → Collaborators → Add with **Write** (not Admin). Prefer a team for volunteers if the org has one.

See `docs/PEOPLE_AND_BETA_OPS.md` (Staff vs Volunteer engineer).
