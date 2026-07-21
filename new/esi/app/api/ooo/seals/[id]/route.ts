import { getCurrentUser } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireOooBetaAccess } from "@/lib/billing/require-ooo-beta-access";
import { getEchoSealById, patchEchoSeal } from "@/lib/db/ooo-echo-seals";
import { listVaultLinksForUser } from "@/lib/db/ooo-vault-links";
import type { EchoSealKind } from "@/types/ooo-echo-seal";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(request: Request, ctx: Ctx) {
  const user = await getCurrentUser();
  const access = await requireOooBetaAccess(request, user?.id ?? null, user?.email);
  if (!access.ok) return access.response;
  const { id } = await ctx.params;
  const seal = await getEchoSealById(id);
  if (!seal) {
    return jsonError(request, 404, { code: "seal_not_found", message: "Seal not found" });
  }
  const links = await listVaultLinksForUser(user!.id);
  if (!links.some((l) => l.vault_id === seal.vault_id)) {
    return jsonError(request, 403, { code: "forbidden", message: "Forbidden" });
  }
  return jsonOk(request, { seal });
}

export async function PATCH(request: Request, ctx: Ctx) {
  const user = await getCurrentUser();
  const access = await requireOooBetaAccess(request, user?.id ?? null, user?.email);
  if (!access.ok) return access.response;
  const { id } = await ctx.params;

  let body: {
    name?: string;
    note?: string | null;
    kind?: EchoSealKind;
    promote?: boolean;
    dismiss?: boolean;
  };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON" });
  }

  const existing = await getEchoSealById(id);
  if (!existing) {
    return jsonError(request, 404, { code: "seal_not_found", message: "Seal not found" });
  }
  const links = await listVaultLinksForUser(user!.id);
  if (!links.some((l) => l.vault_id === existing.vault_id)) {
    return jsonError(request, 403, { code: "forbidden", message: "Forbidden" });
  }

  try {
    const seal = await patchEchoSeal(id, user!.id, {
      name: body.name,
      note: body.note,
      kind: body.kind,
      promote: body.promote === true,
      dismiss: body.dismiss === true,
    });
    return jsonOk(request, { ok: true, seal });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "patch_failed";
    return jsonError(request, 400, { code: "patch_failed", message: msg });
  }
}
