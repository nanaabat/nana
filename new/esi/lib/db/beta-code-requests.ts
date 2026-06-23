import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

export async function insertBetaCodeRequest(params: {
  email: string;
  userId?: string | null;
}): Promise<{ ok: true } | { ok: false; reason: "duplicate" | "not_configured" }> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false, reason: "not_configured" };

  const email = params.email.trim().toLowerCase();
  if (!email) return { ok: false, reason: "not_configured" };

  const { error } = await admin.from("beta_code_requests").insert({
    email,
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
