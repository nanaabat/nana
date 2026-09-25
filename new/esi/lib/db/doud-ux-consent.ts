import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { createSupabaseServerClient } from "@/lib/db/server";
import {
  parseDoudUxConsentSource,
  type DoudUxConsentSource,
} from "@/lib/doud/ux-consent";

export type DoudUxConsentRow = {
  user_id: string;
  opted_in: boolean;
  decided_at: string;
  source: DoudUxConsentSource;
  host: string | null;
  updated_at: string;
};

function mapRow(row: Record<string, unknown>): DoudUxConsentRow {
  return {
    user_id: String(row.user_id),
    opted_in: row.opted_in === true,
    decided_at: String(row.decided_at ?? ""),
    source: parseDoudUxConsentSource(row.source),
    host: row.host != null ? String(row.host) : null,
    updated_at: String(row.updated_at ?? row.decided_at ?? ""),
  };
}

function missingTable(message: string): boolean {
  return /doud_ux_consent|relation|does not exist/i.test(message);
}

export async function getDoudUxConsent(userId: string): Promise<DoudUxConsentRow | null> {
  const admin = createSupabaseServiceRoleClient();
  const db = admin ?? (await createSupabaseServerClient());
  const { data, error } = await db
    .from("doud_ux_consent")
    .select("user_id, opted_in, decided_at, source, host, updated_at")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) {
    if (missingTable(error.message)) return null;
    throw new Error(error.message);
  }
  return data ? mapRow(data as Record<string, unknown>) : null;
}

export async function upsertDoudUxConsent(input: {
  userId: string;
  optedIn: boolean;
  source: DoudUxConsentSource;
  host?: string | null;
}): Promise<DoudUxConsentRow | null> {
  const admin = createSupabaseServiceRoleClient();
  const db = admin ?? (await createSupabaseServerClient());
  const now = new Date().toISOString();
  const { data, error } = await db
    .from("doud_ux_consent")
    .upsert(
      {
        user_id: input.userId,
        opted_in: input.optedIn === true,
        source: input.source,
        host: input.host ?? null,
        decided_at: now,
        updated_at: now,
      },
      { onConflict: "user_id" },
    )
    .select("user_id, opted_in, decided_at, source, host, updated_at")
    .maybeSingle();
  if (error) {
    if (missingTable(error.message)) return null;
    throw new Error(error.message);
  }
  return data ? mapRow(data as Record<string, unknown>) : null;
}

export async function listDoudUxConsent(): Promise<DoudUxConsentRow[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];
  const { data, error } = await admin
    .from("doud_ux_consent")
    .select("user_id, opted_in, decided_at, source, host, updated_at")
    .order("updated_at", { ascending: false })
    .limit(400);
  if (error) {
    if (missingTable(error.message)) return [];
    throw new Error(error.message);
  }
  return (data ?? []).map((row) => mapRow(row as Record<string, unknown>));
}
