-- Keep vault owner_slug aligned with live public profile handles (GitHub-style /u/{handle}/{slug}).
update public.projects p
set owner_slug = lower(ep.handle)
from public.esi_profiles ep
where p.owner_id = ep.user_id
  and ep.handle is not null
  and length(trim(ep.handle)) >= 3
  and lower(trim(ep.handle)) not in ('you', 'user')
  and lower(trim(p.owner_slug)) is distinct from lower(trim(ep.handle));
