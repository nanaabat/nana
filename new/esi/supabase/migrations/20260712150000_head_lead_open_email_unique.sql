-- One open Head Lead application per email (declined rows can re-apply).

-- Collapse any accidental duplicate open apps (keep newest).
with ranked as (
  select
    id,
    row_number() over (
      partition by lower(email)
      order by created_at desc, id desc
    ) as rn
  from public.head_lead_applications
  where status in (
    'pending',
    'reviewing',
    'agreement_sent',
    'signed',
    'accepted'
  )
)
update public.head_lead_applications h
set
  status = 'declined',
  admin_note = trim(
    both from concat_ws(
      E'\n',
      nullif(h.admin_note, ''),
      'Auto-declined: duplicate open application for same email.'
    )
  ),
  updated_at = now()
from ranked r
where h.id = r.id
  and r.rn > 1;

create unique index if not exists idx_head_lead_applications_open_email
  on public.head_lead_applications (lower(email))
  where status in (
    'pending',
    'reviewing',
    'agreement_sent',
    'signed',
    'accepted'
  );
