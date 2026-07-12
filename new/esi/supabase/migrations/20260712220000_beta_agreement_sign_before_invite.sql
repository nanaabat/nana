-- Beta members: send agreement to sign before claiming invite code.

alter table public.beta_code_requests
  drop constraint if exists beta_code_requests_status_check;

alter table public.beta_code_requests
  add constraint beta_code_requests_status_check
  check (status in (
    'pending',
    'agreement_sent',
    'signed',
    'accepted',
    'rejected'
  ));

alter table public.beta_code_requests
  add column if not exists agreement_sign_token uuid;

alter table public.beta_code_requests
  add column if not exists agreement_email_sent_at timestamptz;

alter table public.beta_code_requests
  add column if not exists agreement_signed_at timestamptz;

create unique index if not exists idx_beta_code_requests_sign_token
  on public.beta_code_requests (agreement_sign_token)
  where agreement_sign_token is not null;

-- Accept only after the applicant has signed.
create or replace function public.accept_beta_request_with_invite(
  p_request_id uuid,
  p_admin_id uuid,
  p_cohort text default 'beta-2026-06-27'
)
returns table (
  invite_id uuid,
  invite_code text,
  applicant_email text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_req public.beta_code_requests%rowtype;
  v_invite public.invite_codes%rowtype;
begin
  perform public.release_expired_beta_invite_assignments(30);

  select * into v_req
  from public.beta_code_requests
  where id = p_request_id
    and status = 'signed'
  for update;

  if not found then
    return;
  end if;

  select ic.* into v_invite
  from public.invite_codes ic
  where ic.cohort_id = p_cohort
    and ic.complimentary = false
    and ic.reusable = false
    and ic.redeemed_by is null
    and ic.revoked_at is null
    and ic.code ~ '^ESI-[A-Z0-9]{5}-[A-Z0-9]{5}-[A-Z0-9]{5}$'
    and not exists (
      select 1
      from public.beta_code_requests b
      where b.invite_code_id = ic.id
    )
  order by ic.created_at asc
  for update of ic skip locked
  limit 1;

  if not found then
    return;
  end if;

  update public.beta_code_requests
  set
    status = 'accepted',
    invite_code_id = v_invite.id,
    processed_at = now(),
    processed_by = p_admin_id,
    email_sent_at = now(),
    program_starts_at = now(),
    program_ends_at = now() + interval '30 days',
    discontinued_at = null,
    discontinued_by = null,
    discontinued_reason = null,
    continued_at = null
  where id = p_request_id
    and status = 'signed';

  if not found then
    return;
  end if;

  invite_id := v_invite.id;
  invite_code := v_invite.code;
  applicant_email := v_req.email;
  return next;
end;
$$;

revoke all on function public.accept_beta_request_with_invite(uuid, uuid, text) from public;
grant execute on function public.accept_beta_request_with_invite(uuid, uuid, text) to service_role;