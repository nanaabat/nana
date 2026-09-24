import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireOooBetaAccess } from "@/lib/billing/require-ooo-beta-access";
import { recordEchoMomentBurns } from "@/lib/db/mnem-burns";
import { listOooMoments, upsertOooMoment } from "@/lib/db/ooo-moments";
import { requireCadVaultLink } from "@/lib/ooo/cad-vault-actor";

/** One host round trip may carry up to this many moments (Dood batches ~4s of edits). */
const MOMENTS_BATCH_MAX = 50;

type MomentInput = {
  record_id?: string;
  timeline_id?: string;
  label?: string | null;
  actor?: string | null;
  command?: string | null;
  branch_label?: string | null;
};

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

function normalizeMoments(body: MomentInput & { vault_id?: string; moments?: MomentInput[] }) {
  const items: MomentInput[] = Array.isArray(body.moments) ? body.moments : [body];
  const seen = new Set<string>();
  const out: Array<Required<Pick<MomentInput, "record_id">> & MomentInput> = [];
  for (const item of items) {
    const recordId = item?.record_id?.trim();
    if (!recordId || seen.has(recordId)) continue;
    seen.add(recordId);
    out.push({ ...item, record_id: recordId });
  }
  return out;
}

/**
 * POST one moment ({ vault_id, record_id, ... }) or a batch
 * ({ vault_id, moments: [{ record_id, ... }] }). Batch runs one access gate and
 * one burns call for N upserts; upsert keeps retries idempotent.
 */
export async function POST(request: Request) {
  let body: MomentInput & { vault_id?: string; moments?: MomentInput[] };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON" });
  }

  const vaultId = body.vault_id?.trim();
  const moments = normalizeMoments(body);
  if (!vaultId || moments.length === 0) {
    return jsonError(request, 400, {
      code: "invalid_moment",
      message: "vault_id and record_id (or moments[]) required",
    });
  }
  if (moments.length > MOMENTS_BATCH_MAX) {
    return jsonError(request, 413, {
      code: "batch_too_large",
      message: `At most ${MOMENTS_BATCH_MAX} moments per request`,
    });
  }

  const gate = await requireCadVaultLink(vaultId);
  if (!gate.ok) {
    return jsonError(request, gate.status, { code: gate.code, message: gate.message });
  }
  const access = await requireOooBetaAccess(request, gate.user.id, gate.user.email);
  if (!access.ok) return access.response;

  for (const m of moments) {
    await upsertOooMoment({
      user_id: gate.user.id,
      vault_id: vaultId,
      record_id: m.record_id,
      timeline_id: m.timeline_id,
      label: m.label ?? null,
      actor: m.actor ?? null,
      command: m.command ?? null,
      branch_label: m.branch_label ?? null,
    });
  }

  // MEU: every host moment that reaches Esi burns one Echo Mnem, even when the
  // chronicle mirror is skipped. Dedupe key keeps chronicle + moment paths to one burn.
  await recordEchoMomentBurns({
    userId: gate.user.id,
    projectId: gate.link.esi_project_id,
    moments: moments.map((m) => ({ recordId: m.record_id })),
  }).catch((err) => console.error("[mnem-burns] moment route", err));

  return jsonOk(request, { ok: true, count: moments.length, esi_project_url: gate.link.esi_project_url });
}
