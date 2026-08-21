-- Widen vault activity kinds for Review / Zip (keep Pinup aliases).

alter table esi_vault_activity drop constraint if exists esi_vault_activity_kind_check;

alter table esi_vault_activity
  add constraint esi_vault_activity_kind_check
  check (kind in (
    'member_added',
    'pinup_opened',
    'critique_left',
    'pinup_folded',
    'review_opened',
    'review_merged',
    'zip_proposed'
  ));

comment on table esi_vault_activity is
  'In-app vault collab alerts: member added, Review opened/merged, Zip proposed.';
