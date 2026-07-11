-- Strengthen beta invite architecture:
-- 1) Link warm joins to code requests
-- 2) Atomic claim of a single-use pool code on accept (FOR UPDATE SKIP LOCKED)
-- 3) Unique assignment + release of expired unused assignments (30 days)

alter table public.beta_code_requests
  add column if not exists warm_join_id uuid references public.beta_warm_joins(id) on delete set null;

create index if not exists idx_beta_code_requests_warm_join
  on public.beta_code_requests (warm_join_id)
  where warm_join_id is not null;

-- One invite code → at most one application (idempotent if already applied).
create unique index if not exists idx_beta_code_requests_invite_code_unique
  on public.beta_code_requests (invite_code_id)
  where invite_code_id is not null;

-- Free assigned-but-never-redeemed codes after 30 days so the pool can recycle.
create or replace function public.release_expired_beta_invite_assignments(
  p_ttl_days integer default 30
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  with expired as (
    update public.beta_code_requests b
    set
      invite_code_id = null,
      admin_notes = trim(
        both
        from
          concat(
            coalesce(b.admin_notes, ''),
            case when b.admin_notes is null or b.admin_notes = '' then '' else ' · ' end,
            'Invite assignment expired after ',
            p_ttl_days,
            ' days unused'
          )
      )
    from public.invite_codes ic
    where b.invite_code_id = ic.id
      and b.status = 'accepted'
      and ic.redeemed_by is null
      and ic.revoked_at is null
      and b.email_sent_at is not null
      and b.email_sent_at < now() - make_interval(days => p_ttl_days)
    returning b.id
  )
  select count(*)::integer into v_count from expired;
  return coalesce(v_count, 0);
end;
$$;

-- Atomically lock a pending request + claim one unused pool invite.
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
    and status = 'pending'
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
    email_sent_at = now()
  where id = p_request_id
    and status = 'pending';

  if not found then
    return;
  end if;

  invite_id := v_invite.id;
  invite_code := v_invite.code;
  applicant_email := v_req.email;
  return next;
end;
$$;

revoke all on function public.release_expired_beta_invite_assignments(integer) from public;
revoke all on function public.accept_beta_request_with_invite(uuid, uuid, text) from public;
grant execute on function public.release_expired_beta_invite_assignments(integer) to service_role;
grant execute on function public.accept_beta_request_with_invite(uuid, uuid, text) to service_role;
