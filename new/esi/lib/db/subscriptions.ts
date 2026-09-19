import { createSupabaseServerClient } from "@/lib/db/server";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import type { SubscriptionStatus, UserSubscriptionRow } from "@/types/billing";

function mapRow(raw: Record<string, unknown>): UserSubscriptionRow {
  return {
    user_id: String(raw.user_id),
    stripe_customer_id: (raw.stripe_customer_id as string | null) ?? null,
    stripe_subscription_id: (raw.stripe_subscription_id as string | null) ?? null,
    status: (raw.status as SubscriptionStatus) ?? "incomplete",
    current_period_end: (raw.current_period_end as string | null) ?? null,
    invite_code_id: (raw.invite_code_id as string | null) ?? null,
    canceled_at: (raw.canceled_at as string | null) ?? null,
    product: (raw.product as string | null) ?? null,
    created_at: String(raw.created_at),
    updated_at: String(raw.updated_at),
  };
}

export async function fetchUserSubscription(
  userId: string
): Promise<UserSubscriptionRow | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("user_subscriptions")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    if (/user_subscriptions|relation|does not exist/i.test(error.message)) {
      return null;
    }
    throw new Error(error.message);
  }
  return data ? mapRow(data as Record<string, unknown>) : null;
}

/** Service-role read (after heal / webhook writes). */
export async function fetchUserSubscriptionAdmin(
  userId: string
): Promise<UserSubscriptionRow | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const { data, error } = await admin
    .from("user_subscriptions")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  if (error || !data) return null;
  return mapRow(data as Record<string, unknown>);
}

export async function upsertUserSubscription(
  input: {
    user_id: string;
    stripe_customer_id?: string | null;
    stripe_subscription_id?: string | null;
    status: SubscriptionStatus;
    current_period_end?: string | null;
    invite_code_id?: string | null;
    canceled_at?: string | null;
    /** Stripe metadata.product / esi_product (pro, pro_beta, pro_plus, plus, …). */
    product?: string | null;
  }
): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY required for subscription updates");
  }

  const row: Record<string, unknown> = {
    user_id: input.user_id,
    stripe_customer_id: input.stripe_customer_id ?? null,
    stripe_subscription_id: input.stripe_subscription_id ?? null,
    status: input.status,
    current_period_end: input.current_period_end ?? null,
    invite_code_id: input.invite_code_id ?? null,
    canceled_at: input.canceled_at ?? null,
    updated_at: new Date().toISOString(),
  };
  if (input.product !== undefined) {
    row.product = input.product;
  }

  const { error } = await admin.from("user_subscriptions").upsert(row, { onConflict: "user_id" });

  if (error) throw new Error(error.message);
}

export async function fetchSubscriptionsByUserIds(
  userIds: string[],
): Promise<Map<string, UserSubscriptionRow>> {
  const out = new Map<string, UserSubscriptionRow>();
  const ids = [...new Set(userIds.map((id) => String(id || "").trim()).filter(Boolean))];
  if (ids.length === 0) return out;

  const admin = createSupabaseServiceRoleClient();
  if (!admin) return out;

  for (let i = 0; i < ids.length; i += 100) {
    const chunk = ids.slice(i, i + 100);
    const { data, error } = await admin.from("user_subscriptions").select("*").in("user_id", chunk);
    if (error) {
      if (/user_subscriptions|relation|does not exist/i.test(error.message)) return out;
      continue;
    }
    for (const row of data ?? []) {
      out.set(String((row as { user_id: string }).user_id), mapRow(row as Record<string, unknown>));
    }
  }
  return out;
}

export async function findUserIdByStripeCustomerId(
  stripeCustomerId: string
): Promise<string | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;

  const { data, error } = await admin
    .from("user_subscriptions")
    .select("user_id")
    .eq("stripe_customer_id", stripeCustomerId)
    .maybeSingle();

  if (error || !data) return null;
  return String(data.user_id);
}
