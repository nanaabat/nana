-- Reliable star toggle: SECURITY DEFINER bypasses RLS edge cases on project_stars / nested EXISTS checks.

create or replace function public.toggle_project_star(p_project_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_was_starred boolean;
  v_count integer;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  if not exists (
    select 1 from public.projects p
    where p.id = p_project_id
      and (p.owner_id = v_uid or p.visibility in ('public', 'unlisted'))
  ) then
    return null;
  end if;

  select exists (
    select 1 from public.project_stars s
    where s.project_id = p_project_id and s.user_id = v_uid
  ) into v_was_starred;

  if v_was_starred then
    delete from public.project_stars
    where project_id = p_project_id and user_id = v_uid;
  else
    insert into public.project_stars (project_id, user_id) values (p_project_id, v_uid);
  end if;

  select coalesce(star_count, 0) into v_count
  from public.projects where id = p_project_id;

  return jsonb_build_object('starred', (not v_was_starred)::boolean, 'star_count', v_count);
end;
$$;

revoke all on function public.toggle_project_star(uuid) from public;
grant execute on function public.toggle_project_star(uuid) to authenticated;
