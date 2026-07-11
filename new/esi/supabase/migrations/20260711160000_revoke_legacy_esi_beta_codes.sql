-- Revoke legacy sequential codes (ESI-BETA-001 …) so admin approve never emails them.
-- Paid beta uses the 1000 generated pool: ESI-XXXXX-XXXXX-XXXXX, cohort beta-2026-06-27.

update public.invite_codes
set
  revoked_at = coalesce(revoked_at, now()),
  note = trim(
    both
    from
      concat(
        coalesce(note, ''),
        case when note is null or note = '' then '' else ' · ' end,
        'Revoked legacy ESI-BETA-* — use generated single-use pool only'
      )
  )
where code ~ '^ESI-BETA-[0-9]+$'
  and revoked_at is null;

-- One invite code may be assigned to at most one beta application.
create unique index if not exists idx_beta_code_requests_invite_code_unique
  on public.beta_code_requests (invite_code_id)
  where invite_code_id is not null;
