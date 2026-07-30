import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

export type CustomAdminConsole = {
  id: string;
  slug: string;
  label: string;
  blurb: string;
  accent: string | null;
  body_md: string;
  sort_order: number;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
};

export type AdminLauncherPrefs = {
  admin_email: string;
  layout: "grid" | "list" | "dense";
  hero_title: string | null;
  hero_lede: string | null;
  card_order: string[];
  hidden_ids: string[];
  accents: Record<string, string>;
  group_by_category: boolean;
  updated_at: string;
};

function mapCustom(raw: Record<string, unknown>): CustomAdminConsole {
  return {
    id: String(raw.id),
    slug: String(raw.slug),
    label: String(raw.label),
    blurb: String(raw.blurb ?? ""),
    accent: (raw.accent as string | null) ?? null,
    body_md: String(raw.body_md ?? ""),
    sort_order: Number(raw.sort_order ?? 100),
    created_by: (raw.created_by as string | null) ?? null,
    updated_by: (raw.updated_by as string | null) ?? null,
    created_at: String(raw.created_at),
    updated_at: String(raw.updated_at),
  };
}

function mapPrefs(raw: Record<string, unknown>): AdminLauncherPrefs {
  const order = Array.isArray(raw.card_order)
    ? raw.card_order.map(String)
    : [];
  const hidden = Array.isArray(raw.hidden_ids)
    ? raw.hidden_ids.map(String)
    : [];
  const accents =
    raw.accents && typeof raw.accents === "object" && !Array.isArray(raw.accents)
      ? Object.fromEntries(
          Object.entries(raw.accents as Record<string, unknown>).map(([k, v]) => [
            k,
            String(v),
          ]),
        )
      : {};
  const layoutRaw = String(raw.layout ?? "grid");
  const layout =
    layoutRaw === "list" || layoutRaw === "dense" ? layoutRaw : "grid";
  return {
    admin_email: String(raw.admin_email).toLowerCase(),
    layout,
    hero_title: (raw.hero_title as string | null) ?? null,
    hero_lede: (raw.hero_lede as string | null) ?? null,
    card_order: order,
    hidden_ids: hidden,
    accents,
    group_by_category: raw.group_by_category !== false,
    updated_at: String(raw.updated_at ?? new Date().toISOString()),
  };
}

export function customConsolePath(slug: string): string {
  return `/admin/c/${encodeURIComponent(slug)}`;
}

export function customToLauncherCard(c: CustomAdminConsole) {
  return {
    id: `custom:${c.slug}`,
    path: customConsolePath(c.slug),
    label: c.label,
    blurb: c.blurb || "Custom console",
    status: "shell" as const,
    category: "design" as const,
    accent: c.accent ?? "#94a3b8",
    capability: null,
    custom: true as const,
    slug: c.slug,
    body_md: c.body_md,
  };
}

export async function listCustomConsoles(): Promise<CustomAdminConsole[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];
  const { data, error } = await admin
    .from("esi_admin_custom_consoles")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("label", { ascending: true })
    .limit(100);
  if (error) {
    if (/esi_admin_custom_consoles|relation|does not exist/i.test(error.message)) {
      return [];
    }
    console.error("[admin-studio] list custom", error.message);
    return [];
  }
  return (data ?? []).map((r) => mapCustom(r as Record<string, unknown>));
}

export async function getCustomConsoleBySlug(
  slug: string,
): Promise<CustomAdminConsole | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const { data, error } = await admin
    .from("esi_admin_custom_consoles")
    .select("*")
    .eq("slug", slug.trim().toLowerCase())
    .maybeSingle();
  if (error) {
    if (/esi_admin_custom_consoles|relation|does not exist/i.test(error.message)) {
      return null;
    }
    console.error("[admin-studio] get custom", error.message);
    return null;
  }
  return data ? mapCustom(data as Record<string, unknown>) : null;
}

export async function createCustomConsole(input: {
  slug: string;
  label: string;
  blurb?: string;
  accent?: string | null;
  body_md?: string;
  createdBy: string;
}): Promise<CustomAdminConsole | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const slug = input.slug.trim().toLowerCase();
  const { data, error } = await admin
    .from("esi_admin_custom_consoles")
    .insert({
      slug,
      label: input.label.trim().slice(0, 80),
      blurb: (input.blurb ?? "").trim().slice(0, 280),
      accent: input.accent?.trim() || null,
      body_md: (input.body_md ?? "").slice(0, 20000),
      created_by: input.createdBy,
      updated_by: input.createdBy,
    })
    .select("*")
    .maybeSingle();
  if (error) {
    console.error("[admin-studio] create custom", error.message);
    return null;
  }
  return data ? mapCustom(data as Record<string, unknown>) : null;
}

export async function updateCustomConsole(input: {
  id: string;
  label?: string;
  blurb?: string;
  accent?: string | null;
  body_md?: string;
  sort_order?: number;
  updatedBy: string;
}): Promise<CustomAdminConsole | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const patch: Record<string, unknown> = {
    updated_by: input.updatedBy,
    updated_at: new Date().toISOString(),
  };
  if (input.label != null) patch.label = input.label.trim().slice(0, 80);
  if (input.blurb != null) patch.blurb = input.blurb.trim().slice(0, 280);
  if (input.accent !== undefined) patch.accent = input.accent?.trim() || null;
  if (input.body_md != null) patch.body_md = input.body_md.slice(0, 20000);
  if (input.sort_order != null) patch.sort_order = input.sort_order;
  const { data, error } = await admin
    .from("esi_admin_custom_consoles")
    .update(patch)
    .eq("id", input.id)
    .select("*")
    .maybeSingle();
  if (error) {
    console.error("[admin-studio] update custom", error.message);
    return null;
  }
  return data ? mapCustom(data as Record<string, unknown>) : null;
}

export async function deleteCustomConsole(id: string): Promise<boolean> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return false;
  const { error } = await admin.from("esi_admin_custom_consoles").delete().eq("id", id);
  if (error) {
    console.error("[admin-studio] delete custom", error.message);
    return false;
  }
  return true;
}

export async function getLauncherPrefs(
  email: string,
): Promise<AdminLauncherPrefs | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const { data, error } = await admin
    .from("esi_admin_launcher_prefs")
    .select("*")
    .eq("admin_email", email.trim().toLowerCase())
    .maybeSingle();
  if (error) {
    if (/esi_admin_launcher_prefs|relation|does not exist/i.test(error.message)) {
      return null;
    }
    console.error("[admin-studio] get prefs", error.message);
    return null;
  }
  return data ? mapPrefs(data as Record<string, unknown>) : null;
}

export async function upsertLauncherPrefs(input: {
  email: string;
  layout?: "grid" | "list" | "dense";
  hero_title?: string | null;
  hero_lede?: string | null;
  card_order?: string[];
  hidden_ids?: string[];
  accents?: Record<string, string>;
  group_by_category?: boolean;
}): Promise<AdminLauncherPrefs | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const email = input.email.trim().toLowerCase();
  const existing = await getLauncherPrefs(email);
  const row = {
    admin_email: email,
    layout: input.layout ?? existing?.layout ?? "grid",
    hero_title:
      input.hero_title !== undefined
        ? input.hero_title
        : (existing?.hero_title ?? null),
    hero_lede:
      input.hero_lede !== undefined ? input.hero_lede : (existing?.hero_lede ?? null),
    card_order: input.card_order ?? existing?.card_order ?? [],
    hidden_ids: input.hidden_ids ?? existing?.hidden_ids ?? [],
    accents: input.accents ?? existing?.accents ?? {},
    group_by_category:
      input.group_by_category ?? existing?.group_by_category ?? true,
    updated_at: new Date().toISOString(),
  };
  const { data, error } = await admin
    .from("esi_admin_launcher_prefs")
    .upsert(row, { onConflict: "admin_email" })
    .select("*")
    .maybeSingle();
  if (error) {
    console.error("[admin-studio] upsert prefs", error.message);
    return null;
  }
  return data ? mapPrefs(data as Record<string, unknown>) : null;
}
