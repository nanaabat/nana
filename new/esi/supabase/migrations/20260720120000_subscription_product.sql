-- Store Stripe product key on user_subscriptions for plan resolution
-- (pro / pro_beta / pro_plus / plus / teams_core / legacy gos_core).

alter table public.user_subscriptions
  add column if not exists product text;

comment on column public.user_subscriptions.product is
  'Stripe metadata.product / esi_product key for Individual and Teams SKUs';

create index if not exists idx_user_subscriptions_product
  on public.user_subscriptions (product);
