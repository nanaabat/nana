import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { storeCampusAccount } from "@/lib/doud-campus/google-link";
import type { DoudCampusIntake } from "@/lib/doud-campus/intake";
import { parseDoudCampusLinkId } from "@/lib/doud-campus/link-cookie";
import { isDoudCampusSlot, isDoudCampusTime, type DoudCampusTimeOfDay } from "@/lib/doud-campus/program";
import { schoolById } from "@/lib/doud-campus/schools";

export type DoudCampusSignupRow = {
  id: string;
  email: string;
  name: string;
  phone: string;
  level: "undergraduate" | "graduate";
  schoolId: string;
  major: string;
  timeRanks: string[];
  dayPair: "mon_wed" | "tue_thu";
  timeOfDay: DoudCampusTimeOfDay | "morning" | "afternoon" | "evening";
  cadSoftwares: string[];
  aiTools: string[];
  versioningTools: string[];
  toolsOther: string;
  instagram: string;
  xHandle: string;
  tiktok: string;
  userId: string | null;
  googleEmail: string | null;
  firstMonthWaivedAt: string | null;
  createdAt: string;
};

type DbRow = {
  id: string;
  email: string;
  name: string;
  phone: string;
  level: string;
  school_id: string;
  major: string;
  time_ranks: unknown;
  day_pair: string;
  time_of_day: string;
  cad_softwares: unknown;
  ai_tools: unknown;
  versioning_tools: unknown;
  tools_other: string | null;
  instagram: string | null;
  x_handle: string | null;
  tiktok: string | null;
  user_id: string | null;
  google_email?: string | null;
  first_month_waived_at?: string | null;
  created_at: string;
};

function asStringList(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.map((item) => String(item)) : [];
}

function storedTime(value: string): DoudCampusSignupRow["timeOfDay"] {
  if (isDoudCampusTime(value)) return value;
  if (value === "afternoon" || value === "evening") return value;
  return "morning";
}

function mapRow(row: DbRow): DoudCampusSignupRow {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    phone: row.phone,
    level: row.level === "graduate" ? "graduate" : "undergraduate",
    schoolId: row.school_id,
    major: row.major,
    timeRanks: asStringList(row.time_ranks).filter((id) => isDoudCampusSlot(id)),
    dayPair: row.day_pair === "mon_wed" ? "mon_wed" : "tue_thu",
    timeOfDay: storedTime(row.time_of_day),
    cadSoftwares: asStringList(row.cad_softwares),
    aiTools: asStringList(row.ai_tools),
    versioningTools: asStringList(row.versioning_tools),
    toolsOther: row.tools_other ?? "",
    instagram: row.instagram ?? "",
    xHandle: row.x_handle ?? "",
    tiktok: row.tiktok ?? "",
    userId: row.user_id,
    googleEmail: row.google_email?.trim().toLowerCase() || null,
    firstMonthWaivedAt: row.first_month_waived_at ?? null,
    createdAt: row.created_at,
  };
}

function missingTable(message: string): boolean {
  return /doud_campus_signups|relation|does not exist/i.test(message);
}

export async function getDoudCampusSignupByEmail(
  email: string,
): Promise<DoudCampusSignupRow | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const { data, error } = await admin
    .from("doud_campus_signups")
    .select("*")
    .eq("email", email.trim().toLowerCase())
    .maybeSingle();
  if (error) {
    if (missingTable(error.message)) return null;
    throw new Error(error.message);
  }
  return data ? mapRow(data as DbRow) : null;
}

/** School email first, then the Google email stored after sign-in. */
export async function findDoudCampusSignupByContactEmail(
  email: string,
): Promise<DoudCampusSignupRow | null> {
  const normalized = email.trim().toLowerCase();
  if (!normalized.includes("@")) return null;
  const bySchool = await getDoudCampusSignupByEmail(normalized);
  if (bySchool) return bySchool;

  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const { data, error } = await admin
    .from("doud_campus_signups")
    .select("*")
    .eq("google_email", normalized)
    .order("updated_at", { ascending: false })
    .limit(1);
  if (error) {
    if (missingTable(error.message) || /google_email/i.test(error.message)) return null;
    throw new Error(error.message);
  }
  const row = data?.[0];
  return row ? mapRow(row as DbRow) : null;
}

/** Staff waived the first month. Checkout charges $0 today, then the plan they pick. */
export async function markDoudCampusFirstMonthWaived(input: {
  email: string;
  adminEmail: string;
}): Promise<DoudCampusSignupRow | "missing" | "failed"> {
  const signup = await findDoudCampusSignupByContactEmail(input.email);
  if (!signup) return "missing";
  if (signup.firstMonthWaivedAt) return signup;

  const admin = createSupabaseServiceRoleClient();
  if (!admin) return "failed";
  const { data, error } = await admin
    .from("doud_campus_signups")
    .update({
      first_month_waived_at: new Date().toISOString(),
      first_month_waived_by: input.adminEmail.trim().toLowerCase(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", signup.id)
    .select("*")
    .maybeSingle();
  if (error || !data) return "failed";
  return mapRow(data as DbRow);
}

export async function getDoudCampusSignupByUserId(
  userId: string,
): Promise<DoudCampusSignupRow | null> {
  const id = userId.trim();
  if (!id) return null;
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const { data, error } = await admin
    .from("doud_campus_signups")
    .select("*")
    .eq("user_id", id)
    .order("updated_at", { ascending: false })
    .limit(1);
  if (error) {
    if (missingTable(error.message)) return null;
    throw new Error(error.message);
  }
  const row = data?.[0];
  return row ? mapRow(row as DbRow) : null;
}

/**
 * Attach this Google user to the Join row. School email stays.
 * A previous link on a different row is cleared, and that row is kept.
 */
export async function linkDoudCampusGoogle(input: {
  signupId: string;
  userId: string;
  googleEmail: string;
}): Promise<DoudCampusSignupRow | null> {
  const signupId = parseDoudCampusLinkId(input.signupId);
  const userId = input.userId.trim();
  const googleEmail = input.googleEmail.trim().toLowerCase();
  if (!signupId || !userId || !googleEmail.includes("@")) return null;

  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;

  const current = await admin
    .from("doud_campus_signups")
    .select("*")
    .eq("id", signupId)
    .maybeSingle();
  if (current.error) {
    if (missingTable(current.error.message)) return null;
    throw new Error(current.error.message);
  }
  if (!current.data) return null;

  const stored = storeCampusAccount({
    schoolEmail: String((current.data as DbRow).email ?? ""),
    userId,
    googleEmail,
  });
  if (!stored) return null;

  const now = new Date().toISOString();
  const detached = await admin
    .from("doud_campus_signups")
    .update({ user_id: null, google_email: null, updated_at: now })
    .eq("user_id", stored.userId)
    .neq("id", signupId);
  if (detached.error && !missingTable(detached.error.message)) {
    throw new Error(detached.error.message);
  }

  const { data, error } = await admin
    .from("doud_campus_signups")
    .update({
      user_id: stored.userId,
      google_email: stored.googleEmail,
      updated_at: now,
    })
    .eq("id", signupId)
    .select("*")
    .maybeSingle();
  if (error) {
    if (missingTable(error.message)) return null;
    throw new Error(error.message);
  }
  return data ? mapRow(data as DbRow) : null;
}

export async function countDoudCampusSchool(
  schoolId: string,
  exceptEmail?: string,
): Promise<number> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return 0;
  let query = admin
    .from("doud_campus_signups")
    .select("id", { count: "exact", head: true })
    .eq("school_id", schoolId);
  if (exceptEmail) query = query.neq("email", exceptEmail.trim().toLowerCase());
  const { count, error } = await query;
  if (error) {
    if (missingTable(error.message)) return 0;
    throw new Error(error.message);
  }
  return count ?? 0;
}

export async function saveDoudCampusSignup(
  intake: DoudCampusIntake,
): Promise<{ ok: true; row: DoudCampusSignupRow } | { ok: false; error: string; status: number }> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false, error: "Signups are not available right now.", status: 503 };

  const school = schoolById(intake.schoolId);
  if (!school) return { ok: false, error: "Choose your school.", status: 400 };

  const existing = await getDoudCampusSignupByEmail(intake.email);
  const staying = existing?.schoolId === intake.schoolId;
  if (!staying) {
    const used = await countDoudCampusSchool(intake.schoolId, intake.email);
    if (used >= school.cap) {
      return {
        ok: false,
        error: "That school is not taking new signups right now.",
        status: 409,
      };
    }
  }

  const payload = {
    email: intake.email,
    name: intake.name,
    phone: intake.phone,
    level: intake.level,
    school_id: intake.schoolId,
    major: intake.major,
    time_ranks: intake.timeRanks,
    day_pair: intake.dayPair,
    time_of_day: intake.timeOfDay,
    cad_softwares: intake.cadSoftwares,
    ai_tools: intake.aiTools,
    versioning_tools: intake.versioningTools,
    tools_other: [`Term: ${intake.termId}`, intake.toolsOther].filter(Boolean).join(". "),
    instagram: intake.instagram,
    x_handle: intake.xHandle,
    tiktok: intake.tiktok,
    terms_accepted_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    // user_id and google_email stay as they are. A resubmit must not clear the Google link.
  };

  const { data, error } = await admin
    .from("doud_campus_signups")
    .upsert(payload, { onConflict: "email" })
    .select("*")
    .single();

  if (error || !data) {
    if (error && missingTable(error.message)) {
      return { ok: false, error: "Signups are not available right now.", status: 503 };
    }
    return { ok: false, error: "Could not save your signup. Try again.", status: 500 };
  }
  return { ok: true, row: mapRow(data as DbRow) };
}

export async function listDoudCampusSignups(): Promise<DoudCampusSignupRow[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];
  const { data, error } = await admin
    .from("doud_campus_signups")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(5000);
  if (error) {
    if (missingTable(error.message)) return [];
    throw new Error(error.message);
  }
  return (data ?? []).map((row) => mapRow(row as DbRow));
}
