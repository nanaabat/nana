import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import {
  bindIi1CadVault,
  canWriteIi1CadVault,
  II1_CAD_CHECKOUT_PATH,
  listIi1CadSheets,
  requireIi1CadAttachAccess,
} from "@/lib/ii1/cad-attach";
import { getProjectRole } from "@/lib/db/project-access";
import { listAccessibleProjectsForUser } from "@/lib/db/projects";

async function writableVaults(userId: string) {
  const projects = await listAccessibleProjectsForUser(userId);
  return projects
    .filter((project) => canWriteIi1CadVault(project.membership_role))
    .map((project) => ({ id: project.id, title: project.title || "Vault" }));
}

/** GET /api/ii1/cad-attach: paid CAD gate, writable vaults, optional sheets for one vault. */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Sign in to attach CAD." });
  }

  const access = await requireIi1CadAttachAccess({ userId: user.id, email: user.email });
  if (!access.ok) {
    return jsonOk(request, {
      allowed: false,
      checkoutPath: II1_CAD_CHECKOUT_PATH,
      message: access.error,
      vaults: [] as Array<{ id: string; title: string }>,
      sheets: [] as Array<{ sheetKey: string; filename: string }>,
    });
  }

  const projectId = new URL(request.url).searchParams.get("projectId")?.trim() || "";
  const vaults = await writableVaults(user.id);
  let sheets: Array<{ sheetKey: string; filename: string }> = [];
  if (projectId) {
    const role = await getProjectRole(projectId, user.id);
    if (!canWriteIi1CadVault(role)) {
      return jsonError(request, 403, {
        code: "vault_forbidden",
        message: "You need write access on that vault to list sheets.",
      });
    }
    sheets = await listIi1CadSheets(projectId);
  }

  return jsonOk(request, {
    allowed: true,
    checkoutPath: II1_CAD_CHECKOUT_PATH,
    vaults,
    sheets,
  });
}

/** POST /api/ii1/cad-attach: create a vault now so a sheet can upload before Post. */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Sign in to attach CAD." });
  }

  let body: { action?: string; title?: string };
  try {
    body = (await request.json()) as { action?: string; title?: string };
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  if (String(body.action || "") !== "create_vault") {
    return jsonError(request, 400, { code: "invalid_action", message: "Unknown CAD action." });
  }

  const created = await bindIi1CadVault({
    user,
    createVault: true,
    caption: String(body.title || "").trim() || "II.I process",
  });
  if (!created.ok) {
    return jsonError(request, created.status, { code: created.code, message: created.message });
  }
  return jsonOk(request, {
    ok: true,
    projectId: created.projectId,
    vaults: await writableVaults(user.id),
  });
}
