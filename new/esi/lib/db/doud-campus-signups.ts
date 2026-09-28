import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import type { DoudCampusIntake } from "@/lib/doud-campus/intake";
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
    tools_other: intake.toolsOther,
    instagram: intake.instagram,
    x_handle: intake.xHandle,
    tiktok: intake.tiktok,
    terms_accepted_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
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

export async function attachDoudCampusUser(email: string, userId: string): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return;
  await admin
    .from("doud_campus_signups")
    .update({ user_id: userId, updated_at: new Date().toISOString() })
    .eq("email", email.trim().toLowerCase())
    .is("user_id", null);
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
