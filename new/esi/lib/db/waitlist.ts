import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import type { PricingTierId } from "@/lib/pricing/tiers";

export type WaitlistSignup = {
  id: string;
  email: string;
  tier: PricingTierId;
  user_id: string | null;
  created_at: string;
};

export async function insertWaitlistSignup(params: {
  email: string;
  tier: PricingTierId;
  userId?: string | null;
}): Promise<
  { ok: true } | { ok: false; reason: "duplicate" | "not_configured" | "db_error" }
> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false, reason: "not_configured" };

  const email = params.email.trim().toLowerCase();
  if (!email) return { ok: false, reason: "db_error" };

  const { error } = await admin.from("waitlist_signups").insert({
    email,
    tier: params.tier,
    user_id: params.userId ?? null,
  });

  if (error) {
    if (error.code === "23505" || /duplicate|unique/i.test(error.message)) {
      return { ok: false, reason: "duplicate" };
    }
    console.error("[waitlist] insert failed", error.message);
    return { ok: false, reason: "db_error" };
  }

  return { ok: true };
}

export async function listWaitlistSignups(limit = 500): Promise<WaitlistSignup[] | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;

  const safeLimit = Math.max(1, Math.min(Math.floor(limit), 1000));
  const { data, error } = await admin
    .from("waitlist_signups")
    .select("id,email,tier,user_id,created_at")
    .order("created_at", { ascending: false })
    .limit(safeLimit);

  if (error) throw new Error(error.message);
  return (data ?? []) as WaitlistSignup[];
}

export async function deleteWaitlistSignup(
  id: string,
): Promise<{ ok: true } | { ok: false; reason: "not_configured" | "not_found" | "db_error" }> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false, reason: "not_configured" };

  const { data, error } = await admin
    .from("waitlist_signups")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("[waitlist] delete failed", error.message);
    return { ok: false, reason: "db_error" };
  }
  return data ? { ok: true } : { ok: false, reason: "not_found" };
}
