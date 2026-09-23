import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireOooBetaAccess } from "@/lib/billing/require-ooo-beta-access";
import { recordEchoMomentBurns } from "@/lib/db/mnem-burns";
import { listOooMoments, upsertOooMoment } from "@/lib/db/ooo-moments";
import { requireCadVaultLink } from "@/lib/ooo/cad-vault-actor";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const vaultId = searchParams.get("vault_id")?.trim();
  if (!vaultId) {
    return jsonError(request, 400, { code: "vault_required", message: "vault_id required" });
  }

  const gate = await requireCadVaultLink(vaultId);
  if (!gate.ok) {
    return jsonError(request, gate.status, { code: gate.code, message: gate.message });
  }
  const access = await requireOooBetaAccess(request, gate.user.id, gate.user.email);
  if (!access.ok) return access.response;

  const timelineId = searchParams.get("timeline_id")?.trim() || undefined;
  const moments = await listOooMoments(vaultId, timelineId);
  return jsonOk(request, {
    vault_id: vaultId,
    esi_project_id: gate.link.esi_project_id,
    moments,
  });
}

export async function POST(request: Request) {
  let body: {
    vault_id?: string;
    record_id?: string;
    timeline_id?: string;
    label?: string;
    actor?: string;
    command?: string;
    branch_label?: string;
  };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON" });
  }

  const vaultId = body.vault_id?.trim();
  const recordId = body.record_id?.trim();
  if (!vaultId || !recordId) {
    return jsonError(request, 400, {
      code: "invalid_moment",
      message: "vault_id and record_id required",
    });
  }

  const gate = await requireCadVaultLink(vaultId);
  if (!gate.ok) {
    return jsonError(request, gate.status, { code: gate.code, message: gate.message });
  }
  const access = await requireOooBetaAccess(request, gate.user.id, gate.user.email);
  if (!access.ok) return access.response;

  await upsertOooMoment({
    user_id: gate.user.id,
    vault_id: vaultId,
    record_id: recordId,
    timeline_id: body.timeline_id,
    label: body.label ?? null,
    actor: body.actor ?? null,
    command: body.command ?? null,
    branch_label: body.branch_label ?? null,
  });

  // MEU: every Rhino moment that reaches Esi burns one Echo Mnem, even when the
  // chronicle mirror is skipped. Dedupe key keeps chronicle + moment paths to one burn.
  await recordEchoMomentBurns({
    userId: gate.user.id,
    projectId: gate.link.esi_project_id,
    moments: [{ recordId }],
  }).catch((err) => console.error("[mnem-burns] moment route", err));

  return jsonOk(request, { ok: true, esi_project_url: gate.link.esi_project_url });
}
