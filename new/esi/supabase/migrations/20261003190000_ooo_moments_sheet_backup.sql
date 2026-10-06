-- Vault backup of a moment must remember its sheet.
-- host_tool and sheet_key used to exist only on the in-memory chronicle mirror,
-- so a reload of ooo_moments lost which sheet the moment belonged to.

alter table public.ooo_moments
  add column if not exists host_tool text;

alter table public.ooo_moments
  add column if not exists sheet_key text;

comment on column public.ooo_moments.sheet_key is
  'CAD sheet this moment belongs to (filename or unsaved sheet id). Required so the vault backup is not vault-wide only.';

comment on column public.ooo_moments.host_tool is
  'CAD host that captured the moment (rhino, illustrator, and so on).';

create index if not exists idx_ooo_moments_vault_sheet
  on public.ooo_moments (vault_id, sheet_key, recorded_at desc);
