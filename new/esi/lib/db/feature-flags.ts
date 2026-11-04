import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

export type FeatureRing = "off" | "staff" | "allowlist" | "beta" | "public";
export type FeatureTravelStage =
  | "started"
  | "on_test"
  | "on_beta"
  | "rings_configured"
  | "on_prod";

export type FeatureFlag = {
  key: string;
  description: string;
  enabled: boolean;
  default_ring: FeatureRing;
  continents: string[];
  countries: string[];
  travel_stage: FeatureTravelStage;
  started_at: string;
  test_at: string | null;
  beta_at: string | null;
  rings_at: string | null;
  prod_at: string | null;
  updated_at: string;
};

export type FeatureFlagGrant = {
  id: string;
  flag_key: string;
  email: string;
  note: string | null;
  created_at: string;
};

const RINGS = new Set<FeatureRing>(["off", "staff", "allowlist", "beta", "public"]);
const STAGES = new Set<FeatureTravelStage>([
  "started",
  "on_test",
  "on_beta",
  "rings_configured",
  "on_prod",
]);

function requireAdminClient() {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");
  return admin;
}

function isMissingTable(message: string): boolean {
  return /feature_flags|feature_flag_grants|relation|does not exist/i.test(message);
}

function mapFlag(row: Record<string, unknown>): FeatureFlag {
  const ring = String(row.default_ring ?? "off") as FeatureRing;
  const stage = String(row.travel_stage ?? "started") as FeatureTravelStage;
  return {
    key: String(row.key),
    description: String(row.description ?? ""),
    enabled: Boolean(row.enabled),
    default_ring: RINGS.has(ring) ? ring : "off",
    continents: Array.isArray(row.continents)
      ? (row.continents as unknown[]).map((c) => String(c).toUpperCase())
      : [],
    countries: Array.isArray(row.countries)
      ? (row.countries as unknown[]).map((c) => String(c).toUpperCase())
      : [],
    travel_stage: STAGES.has(stage) ? stage : "started",
    started_at: String(row.started_at ?? ""),
    test_at: row.test_at ? String(row.test_at) : null,
    beta_at: row.beta_at ? String(row.beta_at) : null,
    rings_at: row.rings_at ? String(row.rings_at) : null,
    prod_at: row.prod_at ? String(row.prod_at) : null,
    updated_at: String(row.updated_at ?? ""),
  };
}

function mapGrant(row: Record<string, unknown>): FeatureFlagGrant {
  return {
    id: String(row.id),
    flag_key: String(row.flag_key),
    email: String(row.email).toLowerCase(),
    note: row.note ? String(row.note) : null,
    created_at: String(row.created_at),
  };
}

export async function listFeatureFlags(): Promise<FeatureFlag[]> {
  const admin = requireAdminClient();
  const { data, error } = await admin.from("feature_flags").select("*").order("key");
  if (error) {
    if (isMissingTable(error.message)) return [];
    throw new Error(error.message);
  }
  return ((data ?? []) as Record<string, unknown>[]).map(mapFlag);
}

export async function getFeatureFlag(key: string): Promise<FeatureFlag | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const { data, error } = await admin
    .from("feature_flags")
    .select("*")
    .eq("key", key)
    .maybeSingle();
  if (error) {
    if (isMissingTable(error.message)) return null;
    throw new Error(error.message);
  }
  return data ? mapFlag(data as Record<string, unknown>) : null;
}

export async function upsertFeatureFlag(input: {
  key: string;
  description?: string;
  enabled?: boolean;
  default_ring?: FeatureRing;
  continents?: string[];
  countries?: string[];
}): Promise<FeatureFlag> {
  const key = input.key.trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9._-]{1,79}$/.test(key)) {
    throw new Error("Flag key must be 2–80 chars: letters, numbers, . _ -");
  }
  const ring = input.default_ring ?? "off";
  if (!RINGS.has(ring)) throw new Error("Invalid ring");

  const admin = requireAdminClient();
  const { data, error } = await admin
    .from("feature_flags")
    .upsert(
      {
        key,
        description: (input.description ?? "").slice(0, 500),
        enabled: input.enabled ?? true,
        default_ring: ring,
        continents: (input.continents ?? []).map((c) => c.toUpperCase()),
        countries: (input.countries ?? []).map((c) => c.toUpperCase()),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "key" },
    )
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return mapFlag(data as Record<string, unknown>);
}

export async function updateFeatureFlag(
  key: string,
  patch: Partial<{
    description: string;
    enabled: boolean;
    default_ring: FeatureRing;
    continents: string[];
    countries: string[];
    travel_stage: FeatureTravelStage;
  }>,
): Promise<FeatureFlag> {
  const admin = requireAdminClient();
  const now = new Date().toISOString();
  const body: Record<string, unknown> = { updated_at: now };

  if (patch.description !== undefined) body.description = patch.description.slice(0, 500);
  if (patch.enabled !== undefined) body.enabled = patch.enabled;
  if (patch.default_ring !== undefined) {
    if (!RINGS.has(patch.default_ring)) throw new Error("Invalid ring");
    body.default_ring = patch.default_ring;
    body.rings_at = now;
    if (patch.travel_stage === undefined) {
      body.travel_stage = "rings_configured";
    }
  }
  if (patch.continents !== undefined) {
    body.continents = patch.continents.map((c) => c.toUpperCase());
  }
  if (patch.countries !== undefined) {
    body.countries = patch.countries.map((c) => c.toUpperCase());
  }
  if (patch.travel_stage !== undefined) {
    if (!STAGES.has(patch.travel_stage)) throw new Error("Invalid travel stage");
    body.travel_stage = patch.travel_stage;
    if (patch.travel_stage === "on_test") body.test_at = now;
    if (patch.travel_stage === "on_beta") body.beta_at = now;
    if (patch.travel_stage === "rings_configured") body.rings_at = now;
    if (patch.travel_stage === "on_prod") body.prod_at = now;
  }

  const { data, error } = await admin
    .from("feature_flags")
    .update(body)
    .eq("key", key)
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return mapFlag(data as Record<string, unknown>);
}

export async function listFlagGrants(flagKey?: string): Promise<FeatureFlagGrant[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];
  let q = admin.from("feature_flag_grants").select("*").order("created_at", {
    ascending: false,
  });
  if (flagKey) q = q.eq("flag_key", flagKey);
  const { data, error } = await q;
  if (error) {
    if (isMissingTable(error.message)) return [];
    throw new Error(error.message);
  }
  return ((data ?? []) as Record<string, unknown>[]).map(mapGrant);
}

export async function listFlagGrantEmails(flagKey: string): Promise<string[]> {
  const grants = await listFlagGrants(flagKey);
  return grants.map((g) => g.email);
}

export async function addFlagGrant(
  flagKey: string,
  email: string,
  actorId: string | null,
  note?: string | null,
): Promise<FeatureFlagGrant> {
  const flag = await getFeatureFlag(flagKey);
  if (!flag) throw new Error(`Unknown flag: ${flagKey}`);
  const normalized = email.trim().toLowerCase();
  if (!normalized.includes("@")) throw new Error("Valid email required");

  const admin = requireAdminClient();
  const { data, error } = await admin
    .from("feature_flag_grants")
    .upsert(
      {
        flag_key: flagKey,
        email: normalized,
        note: note?.trim().slice(0, 500) || null,
        created_by: actorId,
      },
      { onConflict: "flag_key,email" },
    )
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return mapGrant(data as Record<string, unknown>);
}

export async function removeFlagGrant(grantId: string): Promise<void> {
  const admin = requireAdminClient();
  const { error } = await admin.from("feature_flag_grants").delete().eq("id", grantId);
  if (error) throw new Error(error.message);
}
