import type { User } from "@supabase/supabase-js";
import { requireGosWriteAccess } from "@/lib/gos/access";
import { GOS_CORE_MONTHLY_USD } from "@/lib/constants/gos";
import { canGosSealVault, getProjectRole } from "@/lib/db/project-access";
import { getVaultLinkByProjectId } from "@/lib/db/ooo-vault-links";
import { createProject } from "@/lib/db/projects";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import type { ProjectRole } from "@/lib/db/project-access-types";

export { ii1SheetKeyFromFilename } from "@/lib/ii1/cad-sheet-key";

export const II1_CAD_CHECKOUT_PATH = "/gos/start";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type Ii1CadAttachVault = {
  id: string;
  title: string;
};

export type Ii1CadSheet = {
  sheetKey: string;
  filename: string;
};

export function canWriteIi1CadVault(role: string | undefined): boolean {
  return canGosSealVault((role as ProjectRole) || "none");
}

const PAID_II1_KINDS = new Set(["project", "live", "behind"]);

/** Free II.I create: image/video media posts with no CAD vault. Everything else is paid. */
export function ii1CreateNeedsPaidPlan(input: {
  projectId?: string | null;
  createVault?: boolean;
  kind?: string | null;
}): boolean {
  if (input.createVault) return true;
  if (String(input.projectId || "").trim()) return true;
  const kind = String(input.kind || "media").trim() || "media";
  return PAID_II1_KINDS.has(kind);
}

/** Same paid gate as GOS: CAD and other acting posts, not looking or free image/video. */
export async function requireIi1CadAttachAccess(params: {
  userId: string | null | undefined;
  email?: string | null;
}) {
  const access = await requireGosWriteAccess(params);
  if (access.ok) return access;
  if (access.code === "gos_paid_required") {
    return {
      ...access,
      error: `Image and video II.I posts are free. CAD posts and other acting require a paid plan ($${GOS_CORE_MONTHLY_USD}/mo).`,
    };
  }
  return access;
}

export type BindIi1CadVaultResult =
  | { ok: true; projectId?: string }
  | { ok: false; status: number; code: string; message: string };

/** Bind a writable vault to a new II.I post. Does not Land or rewrite geometry. */
export async function bindIi1CadVault(input: {
  user: User;
  projectId?: string | null;
  createVault: boolean;
  caption: string;
}): Promise<BindIi1CadVaultResult> {
  const existingId = String(input.projectId || "").trim();
  if (!existingId && !input.createVault) return { ok: true };

  const access = await requireIi1CadAttachAccess({
    userId: input.user.id,
    email: input.user.email,
  });
  if (!access.ok) {
    return { ok: false, status: access.status, code: access.code, message: access.error };
  }

  if (existingId) {
    if (!UUID_RE.test(existingId)) {
      return { ok: false, status: 400, code: "invalid_vault", message: "Pick a valid vault to attach." };
    }
    const role = await getProjectRole(existingId, input.user.id);
    if (!canGosSealVault(role)) {
      return {
        ok: false,
        status: 403,
        code: "vault_forbidden",
        message: "You need write access on that vault to attach it.",
      };
    }
    return { ok: true, projectId: existingId };
  }

  const title = (input.caption.trim() || "II.I process").slice(0, 80);
  const created = await createProject(input.user, {
    title,
    description:
      "CAD linked from an II.I process post. Versions are Echo seals on this vault, not files in the post.",
    visibility: "public",
  });
  if ("project" in created) {
    return { ok: true, projectId: created.project.id };
  }
  return {
    ok: false,
    status: 403,
    code: "vault_limit",
    message: "Vault limit reached. Attach an existing vault or upgrade.",
  };
}

/** Distinct CAD sheets (GOS seals) on a vault. Empty when the vault has no sheet yet. */
export async function listIi1CadSheets(projectId: string): Promise<Ii1CadSheet[]> {
  const id = String(projectId || "").trim();
  if (!UUID_RE.test(id)) return [];
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const vaultIds = new Set<string>([id]);
  const link = await getVaultLinkByProjectId(id).catch(() => null);
  if (link?.vault_id) vaultIds.add(link.vault_id);

  const seen = new Map<string, string>();
  for (const vaultId of vaultIds) {
    const { data, error } = await admin
      .from("gos_moments")
      .select("sheet_key, manifest, created_at")
      .eq("vault_id", vaultId)
      .order("created_at", { ascending: false })
      .limit(80);
    if (error || !data?.length) continue;
    for (const row of data) {
      const key = String((row as { sheet_key?: string }).sheet_key || "").trim();
      if (!key || seen.has(key)) continue;
      const manifest = (row as { manifest?: { original_filename?: string } }).manifest;
      const filename = String(manifest?.original_filename || key).trim() || key;
      seen.set(key, filename);
    }
  }
  return [...seen.entries()].map(([sheetKey, filename]) => ({ sheetKey, filename }));
}
