import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import type { PricingTierId } from "@/lib/pricing/tiers";

export async function insertWaitlistSignup(params: {
  email: string;
  tier: PricingTierId;
  userId?: string | null;
}): Promise<{ ok: true } | { ok: false; reason: "duplicate" | "not_configured" }> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false, reason: "not_configured" };

  const email = params.email.trim().toLowerCase();
  if (!email) return { ok: false, reason: "not_configured" };

  const { error } = await admin.from("waitlist_signups").insert({
    email,
    tier: params.tier,
    user_id: params.userId ?? null,
  });

  if (error) {
    if (/duplicate|unique/i.test(error.message)) {
      return { ok: false, reason: "duplicate" };
    }
    throw new Error(error.message);
  }

  return { ok: true };
}
