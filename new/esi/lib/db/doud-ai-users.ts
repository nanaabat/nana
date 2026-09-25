import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { listDoudUxConsent, type DoudUxConsentRow } from "@/lib/db/doud-ux-consent";
import { DOUD_AI_FIELDS, DOUD_AI_NEVER } from "@/lib/doud/ai-fields";

export type DoudAiUserRow = {
  user_id: string;
  email: string | null;
  handle: string | null;
  name: string | null;
  plan: string | null;
  created_at: string | null;
  ux_opted_in: boolean;
  ux_decided_at: string | null;
  ux_source: string | null;
  hosts: string[];
  vault_count: number;
  seal_count: number;
  last_seal: string | null;
  last_active: string | null;
  doud_wakes: number;
  doud_actions: number;
  doud_lessons: number;
  esi_pages: number;
};

function asRecord(row: unknown): Record<string, unknown> {
  return row && typeof row === "object" ? (row as Record<string, unknown>) : {};
}

export async function listDoudAiUsers(): Promise<{
  fields: typeof DOUD_AI_FIELDS;
  never: typeof DOUD_AI_NEVER;
  users: DoudAiUserRow[];
}> {
  const admin = createSupabaseServiceRoleClient();
  const consents = await listDoudUxConsent();
  const consentByUser = new Map<string, DoudUxConsentRow>();
  for (const row of consents) consentByUser.set(row.user_id, row);

  const users = new Map<string, DoudAiUserRow>();
  const ensure = (id: string): DoudAiUserRow => {
    const existing = users.get(id);
    if (existing) return existing;
    const consent = consentByUser.get(id);
    const created: DoudAiUserRow = {
      user_id: id,
      email: null,
      handle: null,
      name: null,
      plan: null,
      created_at: null,
      ux_opted_in: consent?.opted_in === true,
      ux_decided_at: consent?.decided_at ?? null,
      ux_source: consent?.source ?? null,
      hosts: [],
      vault_count: 0,
      seal_count: 0,
      last_seal: null,
      last_active: null,
      doud_wakes: 0,
      doud_actions: 0,
      doud_lessons: 0,
      esi_pages: 0,
    };
    users.set(id, created);
    return created;
  };

  for (const id of consentByUser.keys()) ensure(id);

  if (!admin) {
    return { fields: DOUD_AI_FIELDS, never: DOUD_AI_NEVER, users: [...users.values()] };
  }

  const { data: subs } = await admin
    .from("user_subscriptions")
    .select("user_id, plan, status")
    .limit(400);
  for (const raw of subs ?? []) {
    const row = asRecord(raw);
    const id = String(row.user_id ?? "");
    if (!id) continue;
    const u = ensure(id);
    u.plan = row.plan != null ? String(row.plan) : u.plan;
  }

  const { data: profiles } = await admin
    .from("esi_profiles")
    .select("user_id, handle, display_name, first_name, last_name, created_at")
    .limit(400);
  for (const raw of profiles ?? []) {
    const row = asRecord(raw);
    const id = String(row.user_id ?? "");
    if (!id) continue;
    const u = ensure(id);
    u.handle = row.handle != null ? String(row.handle) : null;
    const display = String(row.display_name ?? "").trim();
    const first = String(row.first_name ?? "").trim();
    const last = String(row.last_name ?? "").trim();
    u.name = display || [first, last].filter(Boolean).join(" ") || null;
    u.created_at = row.created_at != null ? String(row.created_at) : null;
  }

  const { data: projects } = await admin.from("projects").select("owner_id").limit(2000);
  const vaultCounts = new Map<string, number>();
  for (const raw of projects ?? []) {
    const id = String(asRecord(raw).owner_id ?? "");
    if (!id) continue;
    vaultCounts.set(id, (vaultCounts.get(id) ?? 0) + 1);
  }
  for (const [id, count] of vaultCounts) ensure(id).vault_count = count;

  const { data: seals } = await admin
    .from("ooo_echo_seals")
    .select("owner_id, name, sealed_at")
    .order("sealed_at", { ascending: false })
    .limit(2000);
  const sealCounts = new Map<string, number>();
  for (const raw of seals ?? []) {
    const row = asRecord(raw);
    const id = String(row.owner_id ?? "");
    if (!id) continue;
    sealCounts.set(id, (sealCounts.get(id) ?? 0) + 1);
    const u = ensure(id);
    if (!u.last_seal && row.name) u.last_seal = String(row.name);
  }
  for (const [id, count] of sealCounts) ensure(id).seal_count = count;

  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const { data: events } = await admin
    .from("analytics_events")
    .select("user_id, event, connector, created_at")
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(4000);
  for (const raw of events ?? []) {
    const row = asRecord(raw);
    const id = String(row.user_id ?? "");
    if (!id) continue;
    const u = ensure(id);
    const created = row.created_at != null ? String(row.created_at) : null;
    if (created && (!u.last_active || created > u.last_active)) u.last_active = created;
    const connector = String(row.connector ?? "").trim();
    if (connector && !u.hosts.includes(connector)) u.hosts.push(connector);
    const event = String(row.event ?? "");
    if (event === "doud.wake") u.doud_wakes += 1;
    if (event === "doud.action") u.doud_actions += 1;
    if (event === "doud.lesson") u.doud_lessons += 1;
    if (event === "esi.page") u.esi_pages += 1;
  }

  try {
    const listed = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
    for (const authUser of listed.data.users ?? []) {
      const u = users.get(authUser.id);
      if (u) u.email = authUser.email ?? u.email;
    }
  } catch {
    // Emails stay null when GoTrue admin list is unavailable.
  }

  const sorted = [...users.values()].sort((a, b) => {
    const left = a.last_active || a.created_at || "";
    const right = b.last_active || b.created_at || "";
    return right.localeCompare(left);
  });

  return { fields: DOUD_AI_FIELDS, never: DOUD_AI_NEVER, users: sorted.slice(0, 200) };
}
