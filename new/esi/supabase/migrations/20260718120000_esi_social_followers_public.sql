-- Public-safe followers aggregate: people who marked you as friend|hater|lover.
-- Never expose edge_type (kind) — viewers see identities only.

create or replace view esi_social_followers_public as
select
  e.to_user_id as profile_user_id,
  e.from_user_id as follower_user_id,
  min(e.created_at) as first_marked_at
from esi_social_edges e
where e.edge_type in ('friend', 'hater', 'lover')
group by e.to_user_id, e.from_user_id;

comment on view esi_social_followers_public is
  'Distinct incoming stance edges (friend|hater|lover) without edge_type. Public follower lists must select from this view (or equivalent) so clients never learn H/L/F buckets.';

create index if not exists esi_social_edges_followers_agg_idx
  on esi_social_edges (to_user_id, created_at desc)
  where edge_type in ('friend', 'hater', 'lover');

-- View is readable via service role in app code. No direct anon grant of edge_type.
revoke all on esi_social_followers_public from anon, authenticated;
grant select on esi_social_followers_public to service_role;
