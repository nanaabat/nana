import { parseAdminEmails } from "@/lib/billing/admin";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

export type TeamAdminRow = {
  email: string;
  source: "env" | "db";
  added_by: string | null;
  created_at: string | null;
};

function normalizeEmail(email: string): string | null {
  const v = email.trim().toLowerCase();
  if (!v || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) return null;
  return v.slice(0, 320);
}

function isMissingTable(message: string): boolean {
  return /esi_team_admins|relation|does not exist/i.test(message);
}

export async function fetchDbAdminEmails(): Promise<string[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const { data, error } = await admin
    .from("esi_team_admins")
    .select("email")
    .order("created_at", { ascending: true });

  if (error) {
    if (isMissingTable(error.message)) return [];
    throw new Error(error.message);
  }

  return (data ?? []).map((row) => String(row.email).toLowerCase());
}

export async function isDbAdminEmail(email: string | null | undefined): Promise<boolean> {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  const dbEmails = await fetchDbAdminEmails();
  return dbEmails.includes(normalized);
}

export async function fetchTeamAdminRoster(): Promise<TeamAdminRow[]> {
  const envEmails = parseAdminEmails();
  const envSet = new Set(envEmails);

  const admin = createSupabaseServiceRoleClient();
  const roster: TeamAdminRow[] = envEmails.map((email) => ({
    email,
    source: "env" as const,
    added_by: null,
    created_at: null,
  }));

  if (!admin) return roster;

  const { data, error } = await admin
    .from("esi_team_admins")
    .select("email, added_by, created_at")
    .order("created_at", { ascending: true });

  if (error) {
    if (isMissingTable(error.message)) return roster;
    throw new Error(error.message);
  }

  for (const row of data ?? []) {
    const email = String(row.email).toLowerCase();
    if (envSet.has(email)) continue;
    roster.push({
      email,
      source: "db",
      added_by: row.added_by ? String(row.added_by) : null,
      created_at: String(row.created_at),
    });
  }

  return roster;
}

export async function addTeamAdminEmail(email: string, addedByUserId: string): Promise<TeamAdminRow> {
  const normalized = normalizeEmail(email);
  if (!normalized) throw new Error("Invalid email");

  if (parseAdminEmails().includes(normalized)) {
    throw new Error("Email is already an OG admin in ESI_ADMIN_EMAILS");
  }

  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const { data, error } = await admin
    .from("esi_team_admins")
    .insert({ email: normalized, added_by: addedByUserId })
    .select("email, added_by, created_at")
    .single();

  if (error) {
    if (/duplicate|unique/i.test(error.message)) throw new Error("Email already on the team");
    throw new Error(error.message);
  }

  return {
    email: String(data.email),
    source: "db",
    added_by: data.added_by ? String(data.added_by) : null,
    created_at: String(data.created_at),
  };
}

export async function removeTeamAdminEmail(email: string): Promise<void> {
  const normalized = normalizeEmail(email);
  if (!normalized) throw new Error("Invalid email");

  if (parseAdminEmails().includes(normalized)) {
    throw new Error("Cannot remove OG admins configured in ESI_ADMIN_EMAILS");
  }

  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const { error } = await admin.from("esi_team_admins").delete().eq("email", normalized);
  if (error) throw new Error(error.message);
}
