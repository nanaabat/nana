import { defaultTeamCapabilities } from "@/lib/admin/team-access";
import { parseAdminEmails } from "@/lib/billing/admin";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

export type TeamAdminRow = {
  email: string;
  source: "env" | "db";
  added_by: string | null;
  created_at: string | null;
  capabilities: string[] | null;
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
    capabilities: null,
  }));

  if (!admin) return roster;

  const { data, error } = await admin
    .from("esi_team_admins")
    .select("email, added_by, created_at, capabilities")
    .order("created_at", { ascending: true });

  if (error) {
    if (isMissingTable(error.message)) return roster;
    // capabilities column may be missing pre-migration
    if (/capabilities/i.test(error.message)) {
      const fallback = await admin
        .from("esi_team_admins")
        .select("email, added_by, created_at")
        .order("created_at", { ascending: true });
      if (fallback.error) throw new Error(fallback.error.message);
      for (const row of fallback.data ?? []) {
        const email = String(row.email).toLowerCase();
        if (envSet.has(email)) continue;
        roster.push({
          email,
          source: "db",
          added_by: row.added_by ? String(row.added_by) : null,
          created_at: String(row.created_at),
          capabilities: null,
        });
      }
      return roster;
    }
    throw new Error(error.message);
  }

  for (const row of data ?? []) {
    const email = String(row.email).toLowerCase();
    if (envSet.has(email)) continue;
    const caps = Array.isArray(row.capabilities)
      ? (row.capabilities as string[])
      : null;
    roster.push({
      email,
      source: "db",
      added_by: row.added_by ? String(row.added_by) : null,
      created_at: String(row.created_at),
      capabilities: caps,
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

  const safeCaps = defaultTeamCapabilities();
  let { data, error } = await admin
    .from("esi_team_admins")
    .insert({
      email: normalized,
      added_by: addedByUserId,
      capabilities: safeCaps,
    })
    .select("email, added_by, created_at, capabilities")
    .single();

  if (error && /capabilities/i.test(error.message)) {
    ({ data, error } = await admin
      .from("esi_team_admins")
      .insert({ email: normalized, added_by: addedByUserId })
      .select("email, added_by, created_at")
      .single());
  }

  if (error) {
    if (/duplicate|unique/i.test(error.message)) throw new Error("Email already on the team");
    throw new Error(error.message);
  }
  if (!data) throw new Error("Insert succeeded but no row returned");

  return {
    email: String(data.email),
    source: "db",
    added_by: data.added_by ? String(data.added_by) : null,
    created_at: String(data.created_at),
    capabilities: Array.isArray((data as { capabilities?: unknown }).capabilities)
      ? ((data as { capabilities: string[] }).capabilities)
      : safeCaps,
  };
}

/** Capability override for a DB team admin, or null for defaults. */
export async function getTeamAdminCapabilities(
  email: string,
): Promise<string[] | null> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return null;
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const { data, error } = await admin
    .from("esi_team_admins")
    .select("capabilities")
    .eq("email", normalized)
    .maybeSingle();
  if (error || !data) return null;
  return Array.isArray(data.capabilities) ? (data.capabilities as string[]) : null;
}

export async function setTeamAdminCapabilities(
  email: string,
  capabilities: string[] | null,
): Promise<TeamAdminRow> {
  const normalized = normalizeEmail(email);
  if (!normalized) throw new Error("Invalid email");
  if (parseAdminEmails().includes(normalized)) {
    throw new Error("Cannot override OG admin capabilities via DB");
  }
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const { data, error } = await admin
    .from("esi_team_admins")
    .update({ capabilities })
    .eq("email", normalized)
    .select("email, added_by, created_at, capabilities")
    .single();

  if (error) throw new Error(error.message);

  return {
    email: String(data.email),
    source: "db",
    added_by: data.added_by ? String(data.added_by) : null,
    created_at: String(data.created_at),
    capabilities: Array.isArray(data.capabilities)
      ? (data.capabilities as string[])
      : null,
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
