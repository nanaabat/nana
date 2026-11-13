import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { newWaitlistReferralCode, normalizeWaitlistRef } from "@/lib/waitlist/referral";

export type WaitlistSignup = {
  id: string;
  email: string;
  tier: string;
  user_id: string | null;
  created_at: string;
  referral_code: string | null;
  referred_by: string | null;
  /** Real ascending signup order (1 = earliest). Admin / ops truth. */
  queue_ordinal: number;
  /** People who joined with this signup's code. Existing referred_by rows. */
  referral_count: number;
};

export type WaitlistJoinResult = {
  /** Real ascending signup order (1 = earliest). */
  ordinal: number;
  referralCode: string;
  alreadyRegistered: boolean;
};

type AdminClient = NonNullable<ReturnType<typeof createSupabaseServiceRoleClient>>;

function isUniqueViolation(error: { code?: string; message?: string }): boolean {
  return error.code === "23505" || /duplicate|unique/i.test(error.message ?? "");
}

function isReferralCodeCollision(error: { message?: string; details?: string }): boolean {
  return /referral_code/i.test(`${error.message ?? ""} ${error.details ?? ""}`);
}

async function ordinalFor(admin: AdminClient, createdAt: string): Promise<number> {
  const { count, error } = await admin
    .from("waitlist_signups")
    .select("id", { count: "exact", head: true })
    .lte("created_at", createdAt);
  if (error || count == null) return 1;
  return Math.max(1, count);
}

async function referrerCodeFor(
  admin: AdminClient,
  rawRef: string | null | undefined,
  email: string,
): Promise<string | null> {
  const code = normalizeWaitlistRef(rawRef);
  if (!code) return null;
  const { data, error } = await admin
    .from("waitlist_signups")
    .select("email, referral_code")
    .eq("referral_code", code)
    .maybeSingle();
  if (error || !data?.referral_code) return null;
  if (String(data.email ?? "").trim().toLowerCase() === email) return null;
  return String(data.referral_code);
}

async function ensureReferralCode(
  admin: AdminClient,
  row: { id: string; referral_code: string | null },
): Promise<string> {
  if (row.referral_code) return row.referral_code;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const referralCode = newWaitlistReferralCode();
    const { data, error } = await admin
      .from("waitlist_signups")
      .update({ referral_code: referralCode })
      .eq("id", row.id)
      .is("referral_code", null)
      .select("referral_code")
      .maybeSingle();
    if (!error && data?.referral_code) return String(data.referral_code);
    if (error && !isReferralCodeCollision(error)) break;
  }
  const { data } = await admin
    .from("waitlist_signups")
    .select("referral_code")
    .eq("id", row.id)
    .maybeSingle();
  return data?.referral_code ? String(data.referral_code) : newWaitlistReferralCode();
}

async function savedJoin(
  admin: AdminClient,
  email: string,
  tier: string,
): Promise<WaitlistJoinResult | null> {
  const { data, error } = await admin
    .from("waitlist_signups")
    .select("id, created_at, referral_code")
    .eq("email", email)
    .eq("tier", tier)
    .maybeSingle();
  if (error || !data?.id || !data.created_at) return null;
  const referralCode = await ensureReferralCode(admin, {
    id: String(data.id),
    referral_code: data.referral_code ? String(data.referral_code) : null,
  });
  return {
    ordinal: await ordinalFor(admin, String(data.created_at)),
    referralCode,
    alreadyRegistered: true,
  };
}

export async function insertWaitlistSignup(params: {
  email: string;
  tier: string;
  userId?: string | null;
  referredBy?: string | null;
}): Promise<
  | { ok: true; join: WaitlistJoinResult }
  | { ok: false; reason: "not_configured" | "db_error" }
> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false, reason: "not_configured" };

  const email = params.email.trim().toLowerCase();
  if (!email) return { ok: false, reason: "db_error" };

  const referredBy = await referrerCodeFor(admin, params.referredBy, email);

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const referralCode = newWaitlistReferralCode();
    const { data, error } = await admin
      .from("waitlist_signups")
      .insert({
        email,
        tier: params.tier,
        user_id: params.userId ?? null,
        referral_code: referralCode,
        referred_by: referredBy,
      })
      .select("id, created_at, referral_code")
      .single();

    if (!error && data?.created_at && data.referral_code) {
      return {
        ok: true,
        join: {
          ordinal: await ordinalFor(admin, String(data.created_at)),
          referralCode: String(data.referral_code),
          alreadyRegistered: false,
        },
      };
    }

    if (error && isUniqueViolation(error)) {
      if (isReferralCodeCollision(error)) continue;
      const existing = await savedJoin(admin, email, params.tier);
      if (existing) return { ok: true, join: existing };
      return { ok: false, reason: "db_error" };
    }

    if (error) {
      console.error("[waitlist] insert failed", error.code ?? "unknown");
      return { ok: false, reason: "db_error" };
    }
  }

  return { ok: false, reason: "db_error" };
}

export async function listWaitlistSignups(
  limit = 500,
): Promise<{ signups: WaitlistSignup[]; total: number } | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;

  const safeLimit = Math.max(1, Math.min(Math.floor(limit), 1000));

  const { count: totalCount, error: countError } = await admin
    .from("waitlist_signups")
    .select("id", { count: "exact", head: true });
  if (countError) throw new Error(countError.message);

  const total = Math.max(0, totalCount ?? 0);

  const { data, error } = await admin
    .from("waitlist_signups")
    .select("id,email,tier,user_id,created_at,referral_code,referred_by")
    .order("created_at", { ascending: false })
    .limit(safeLimit);

  if (error) throw new Error(error.message);

  const { data: referralRows, error: referralError } = await admin
    .from("waitlist_signups")
    .select("referred_by")
    .not("referred_by", "is", null);
  if (referralError) throw new Error(referralError.message);

  const referralCountByCode = new Map<string, number>();
  for (const row of referralRows ?? []) {
    const code = String(row.referred_by ?? "").trim().toLowerCase();
    if (!code) continue;
    referralCountByCode.set(code, (referralCountByCode.get(code) ?? 0) + 1);
  }

  const rows = (data ?? []) as Omit<WaitlistSignup, "queue_ordinal" | "referral_count">[];
  const sortedAsc = [...rows].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const windowStart = Math.max(1, total - sortedAsc.length + 1);
  const ordinalById = new Map(
    sortedAsc.map((row, index) => [String(row.id), windowStart + index]),
  );

  return {
    total,
    signups: rows.map((row) => {
      const referralCode = row.referral_code ? String(row.referral_code) : null;
      return {
        ...row,
        referral_code: referralCode,
        referred_by: row.referred_by ? String(row.referred_by) : null,
        queue_ordinal: ordinalById.get(String(row.id)) ?? windowStart,
        referral_count: referralCode
          ? (referralCountByCode.get(referralCode.trim().toLowerCase()) ?? 0)
          : 0,
      };
    }),
  };
}

export async function countWaitlistReferrals(code: string): Promise<number> {
  const admin = createSupabaseServiceRoleClient();
  const normalized = code.trim().toLowerCase();
  if (!admin || !normalized) return 0;
  const { count, error } = await admin
    .from("waitlist_signups")
    .select("id", { count: "exact", head: true })
    .eq("referred_by", normalized);
  if (error || count == null) return 0;
  return count;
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
    console.error("[waitlist] delete failed", error.code ?? "unknown");
    return { ok: false, reason: "db_error" };
  }
  return data ? { ok: true } : { ok: false, reason: "not_found" };
}
