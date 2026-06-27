# Beta invite codes (local only)

This folder holds **generated beta invite codes**. Nothing sensitive is committed to git.

## After importing to Supabase

Delete plaintext exports immediately:

- `codes.txt`, `codes.csv`, `import.sql`, `schema-patch.sql`, `manifest.json`

Keep only:

- `codes.enc.json` — encrypted archive
- `.vault-key` — decryption key (back up offline)

## Generate codes

```bash
npm run generate:beta-invites
```

## Admin acceptance flow

1. Applicant requests beta at `/pricing` → row in `beta_code_requests`.
2. Admin opens `/admin` → **Beta invites** tab.
3. Click **Accept & email** → assigns next unused code from `invite_codes` pool and emails via Resend.

### Vercel env (esi-test)

```
ESI_ADMIN_EMAILS=you@example.com
ESI_RESEND_API_KEY=re_...
ESI_EMAIL_FROM=Esi <beta@yourdomain.com>
ESI_BETA_INVITE_COHORT=beta-2026-06-27   # optional
SUPABASE_SERVICE_ROLE_KEY=...
```

Run migration `20260628120000_beta_requests_admin.sql` in Supabase before using admin accept.

## Security

- Never commit codes or `.vault-key`.
- Codes live in Supabase after import; local plaintext should be deleted.
