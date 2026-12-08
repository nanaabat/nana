import type { User } from "@supabase/supabase-js";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import {
  parseDoudWaitlistStatus,
  waitlistJoinedAt,
  type DoudWaitlistStatus,
} from "@/lib/doud-waitlist/rules";
import { newWaitlistReferralCode } from "@/lib/waitlist/referral";

export type DoudWaitlistRow = {
  userId: string;
  email: string;
  status: DoudWaitlistStatus;
  joinedAt: string;
};

type Admin = NonNullable<ReturnType<typeof createSupabaseServiceRoleClient>>;

function missingTable(error: { code?: string; message?: string } | null): boolean {
  const message = error?.message ?? "";
  return error?.code === "42P01" || /doud_waitlist|waitlist_signups|does not exist|schema cache/i.test(message);
}

async function priorSignup(admin: Admin, email: string): Promise<{ id: string; createdAt: string; userId: string | null } | null> {
  const { data, error } = await admin
    .from("waitlist_signups")
    .select("id, created_at, user_id")
    .eq("email", email)
    .order("created_at", { ascending: true })
    .limit(1);
  if (error) {
    if (missingTable(error)) return null;
    return null;
  }
  const row = data?.[0];
  if (!row?.id || !row.created_at) return null;
  return {
    id: String(row.id),
    createdAt: String(row.created_at),
    userId: row.user_id ? String(row.user_id) : null,
  };
}

async function linkPriorSignup(admin: Admin, prior: { id: string; userId: string | null }, userId: string) {
  if (prior.userId === userId) return;
  if (prior.userId) return;
  await admin.from("waitlist_signups").update({ user_id: userId }).eq("id", prior.id).is("user_id", null);
}

/** One public-list row, the same list the old form used. A missing table is ignored. */
async function rememberPublicSignup(admin: Admin, email: string, userId: string) {
  const { error } = await admin.from("waitlist_signups").insert({
    email,
    tier: "pro",
    user_id: userId,
    referral_code: newWaitlistReferralCode(),
  });
  if (!error) return;
  if (missingTable(error)) return;
  if (error.code === "23505" || /duplicate|unique/i.test(error.message ?? "")) return;
}

function mapRow(row: { user_id?: string; email?: string; status?: string; joined_at?: string }): DoudWaitlistRow | null {
  const status = parseDoudWaitlistStatus(row.status);
  if (!row.user_id || !row.email || !status || !row.joined_at) return null;
  return {
    userId: String(row.user_id),
    email: String(row.email),
    status,
    joinedAt: String(row.joined_at),
  };
}

export async function readDoudWaitlist(
  userId: string,
  admin: Admin | null = createSupabaseServiceRoleClient(),
): Promise<DoudWaitlistRow | null | "unknown"> {
  if (!admin) return "unknown";
  const { data, error } = await admin
    .from("doud_waitlist")
    .select("user_id, email, status, joined_at")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) {
    if (missingTable(error)) return null;
    return "unknown";
  }
  if (!data) return null;
  return mapRow(data) ?? "unknown";
}

/** Read status for the proxy gate. Unknown means the table could not be read. */
export async function readDoudWaitlistStatus(
  userId: string,
  admin: Admin | null = createSupabaseServiceRoleClient(),
): Promise<DoudWaitlistStatus | null | "unknown"> {
  const row = await readDoudWaitlist(userId, admin);
  if (row === "unknown") return "unknown";
  return row?.status ?? null;
}

/**
 * Put this Doud account on the list once.
 * An email already stored by the public form keeps that joined time and is linked.
 * A second list row is not created.
 */
export async function ensureDoudWaitlist(
  user: Pick<User, "id" | "email">,
  admin: Admin | null = createSupabaseServiceRoleClient(),
): Promise<DoudWaitlistRow | null> {
  const email = user.email?.trim().toLowerCase() ?? "";
  if (!user.id || !email) return null;
  if (!admin) return null;

  const existing = await readDoudWaitlist(user.id, admin);
  if (existing && existing !== "unknown") return existing;

  const prior = await priorSignup(admin, email);
  const joinedAt = waitlistJoinedAt(prior?.createdAt ?? null, new Date());
  const { data, error } = await admin
    .from("doud_waitlist")
    .insert({
      user_id: user.id,
      email,
      status: "waitlisted",
      joined_at: joinedAt,
    })
    .select("user_id, email, status, joined_at")
    .maybeSingle();

  if (error && (error.code === "23505" || /duplicate|unique/i.test(error.message ?? ""))) {
    const again = await readDoudWaitlist(user.id, admin);
    return again && again !== "unknown" ? again : null;
  }
  if (error || !data) return null;
  if (prior) await linkPriorSignup(admin, prior, user.id);
  else await rememberPublicSignup(admin, email, user.id);
  return mapRow(data);
}
