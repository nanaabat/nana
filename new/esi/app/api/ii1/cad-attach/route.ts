import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import {
  canWriteIi1CadVault,
  II1_CAD_CHECKOUT_PATH,
  requireIi1CadAttachAccess,
} from "@/lib/ii1/cad-attach";
import { listAccessibleProjectsForUser } from "@/lib/db/projects";

/** GET /api/ii1/cad-attach: whether this account can attach CAD, plus writable vaults. */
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
    });
  }

  const projects = await listAccessibleProjectsForUser(user.id);
  const vaults = projects
    .filter((project) => canWriteIi1CadVault(project.membership_role))
    .map((project) => ({ id: project.id, title: project.title || "Vault" }));

  return jsonOk(request, {
    allowed: true,
    checkoutPath: II1_CAD_CHECKOUT_PATH,
    vaults,
  });
}
