import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireAdminCapability } from "@/lib/auth/require-capability";
import { isBuiltInConsoleId } from "@/lib/admin/consoles";
import {
  createCustomConsole,
  deleteCustomConsole,
  getLauncherPrefs,
  listCustomConsoles,
  updateCustomConsole,
  upsertLauncherPrefs,
} from "@/lib/db/admin-studio";

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export async function GET(request: Request) {
  const gate = await requireAdminCapability(request, "admin_console");
  if (!gate.ok) return gate.response;
  const { admin } = gate;

  const [custom, prefs] = await Promise.all([
    listCustomConsoles(),
    getLauncherPrefs(admin.email),
  ]);

  return jsonOk(request, {
    custom,
    prefs:
      prefs ??
      ({
        admin_email: admin.email,
        layout: "grid",
        hero_title: null,
        hero_lede: null,
        card_order: [],
        hidden_ids: [],
        accents: {},
        group_by_category: true,
        updated_at: new Date().toISOString(),
      } as const),
  });
}

export async function POST(request: Request) {
  const gate = await requireAdminCapability(request, "admin_console");
  if (!gate.ok) return gate.response;
  const { admin } = gate;

  let body: {
    action?: string;
    id?: string;
    slug?: string;
    label?: string;
    blurb?: string;
    accent?: string | null;
    body_md?: string;
    sort_order?: number;
    layout?: "grid" | "list" | "dense";
    hero_title?: string | null;
    hero_lede?: string | null;
    card_order?: string[];
    hidden_ids?: string[];
    accents?: Record<string, string>;
    group_by_category?: boolean;
  };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON" });
  }

  const action = body.action?.trim() || "";

  if (action === "create_console") {
    const slug = (body.slug ?? "").trim().toLowerCase();
    const label = (body.label ?? "").trim();
    if (!slug || !SLUG_RE.test(slug) || slug.length > 48) {
      return jsonError(request, 400, {
        code: "invalid_slug",
        message: "Slug must be lowercase kebab-case (2–48 chars)",
      });
    }
    if (isBuiltInConsoleId(slug) || slug === "c" || slug === "application") {
      return jsonError(request, 400, {
        code: "reserved_slug",
        message: "That slug is reserved for a built-in route",
      });
    }
    if (!label) {
      return jsonError(request, 400, { code: "missing_label", message: "Label required" });
    }
    const created = await createCustomConsole({
      slug,
      label,
      blurb: body.blurb,
      accent: body.accent,
      body_md: body.body_md,
      createdBy: admin.email,
    });
    if (!created) {
      return jsonError(request, 502, {
        code: "create_failed",
        message:
          "Could not create console. Apply migration 20260715170000_admin_os_studio.sql if missing.",
      });
    }
    return jsonOk(request, { ok: true, console: created });
  }

  if (action === "update_console") {
    const id = body.id?.trim();
    if (!id) {
      return jsonError(request, 400, { code: "missing_id", message: "id required" });
    }
    const updated = await updateCustomConsole({
      id,
      label: body.label,
      blurb: body.blurb,
      accent: body.accent,
      body_md: body.body_md,
      sort_order: body.sort_order,
      updatedBy: admin.email,
    });
    if (!updated) {
      return jsonError(request, 502, {
        code: "update_failed",
        message: "Could not update console",
      });
    }
    return jsonOk(request, { ok: true, console: updated });
  }

  if (action === "delete_console") {
    const id = body.id?.trim();
    if (!id) {
      return jsonError(request, 400, { code: "missing_id", message: "id required" });
    }
    const ok = await deleteCustomConsole(id);
    if (!ok) {
      return jsonError(request, 502, {
        code: "delete_failed",
        message: "Could not delete console",
      });
    }
    return jsonOk(request, { ok: true });
  }

  if (action === "save_prefs") {
    const prefs = await upsertLauncherPrefs({
      email: admin.email,
      layout: body.layout,
      hero_title: body.hero_title,
      hero_lede: body.hero_lede,
      card_order: body.card_order,
      hidden_ids: body.hidden_ids,
      accents: body.accents,
      group_by_category: body.group_by_category,
    });
    if (!prefs) {
      return jsonError(request, 502, {
        code: "prefs_failed",
        message:
          "Could not save prefs. Apply migration 20260715170000_admin_os_studio.sql if missing.",
      });
    }
    return jsonOk(request, { ok: true, prefs });
  }

  return jsonError(request, 400, {
    code: "invalid_action",
    message: "Unknown action",
  });
}
