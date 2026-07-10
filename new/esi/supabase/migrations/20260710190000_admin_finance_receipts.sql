-- Private storage for company ledger receipt images (admin-only via API).

insert into storage.buckets (id, name, public)
select 'admin-finance', 'admin-finance', false
where not exists (select 1 from storage.buckets where id = 'admin-finance');
