# In-house beta intro scheduling

Applicants on `/beta` pick an open slot from Esi’s built-in scheduler — no Calendly or paid calendar service.

## How it works

1. Applicant enters email.
2. Open 30-minute slots load for the next few weeks (Mon–Fri, 9am–5pm ET by default).
3. Slots rotate between hosts so the **earliest available time** wins (round-robin by booking load).
4. Applicant books a slot, then clicks **Send application**.
5. Both admins in `ESI_ADMIN_EMAILS` get a Resend notification with the time and host.

## Env vars

```env
ESI_ADMIN_EMAILS=nturkson@gsd.harvard.edu,turkson.nanaabaa@gmail.com
SUPABASE_SERVICE_ROLE_KEY=...

# Optional — defaults to ESI_ADMIN_EMAILS
ESI_BETA_SCHEDULER_HOSTS=nturkson@gsd.harvard.edu,turkson.nanaabaa@gmail.com

# Optional tuning
ESI_BETA_SCHEDULER_TIMEZONE=America/New_York
ESI_BETA_SCHEDULER_SLOT_MINUTES=30
ESI_BETA_SCHEDULER_START_HOUR=9
ESI_BETA_SCHEDULER_END_HOUR=17
ESI_BETA_SCHEDULER_DAYS=1,2,3,4,5
ESI_BETA_SCHEDULER_HORIZON_DAYS=21
ESI_BETA_SCHEDULER_MAX_SLOTS=48
```

## Database

**Fresh Supabase project?** Run the full bootstrap in SQL Editor (one paste):

→ [`supabase/bootstrap/beta-program.sql`](../supabase/bootstrap/beta-program.sql)

Or apply migrations in order if you already have `invite_codes` / `beta_code_requests`:

- `20260623150000_beta_code_requests.sql`
- `20260628120000_beta_requests_admin.sql`
- `20260628140000_beta_requests_calendly.sql`
- `20260628160000_beta_intro_bookings.sql`

## API

| Route | Method | Purpose |
|-------|--------|---------|
| `/api/beta/intro-slots` | GET | List open slots |
| `/api/beta/intro-book` | POST | Book `{ email, startsAt }` |
| `/api/beta/intro-book` | DELETE | Cancel `{ bookingId, email }` |
| `/api/beta/request-code` | POST | Submit `{ email, bookingId }` |

## Admin

`/admin` → Beta invites shows intro call time and host email per application.
