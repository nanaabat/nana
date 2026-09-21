import { getCurrentUser } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireOooBetaAccess } from "@/lib/billing/require-ooo-beta-access";
import { createSupabaseServerClient } from "@/lib/db/server";
import { listOooMoments } from "@/lib/db/ooo-moments";
import { listVaultLinksForUser } from "@/lib/db/ooo-vault-links";
import {
  backfillSealsFromMoments,
  getEchoSealById,
  getEchoSealByTip,
  listEchoSeals,
  upsertEchoSeal,
} from "@/lib/db/ooo-echo-seals";
import {
  momentsInSealSpan,
  promiseCopy,
  sealActions,
  sheetLabel,
} from "@/lib/ooo/echo-seals";
import { env } from "@/config/env";
import type { EchoSealKind, EchoSealPromise } from "@/types/ooo-echo-seal";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  const access = await requireOooBetaAccess(request, user?.id ?? null, user?.email);
  if (!access.ok) return access.response;

  const { searchParams } = new URL(request.url);
  const vaultId = searchParams.get("vault_id")?.trim() || "";
  const sealId = searchParams.get("seal_id")?.trim() || "";
  const recordId = searchParams.get("record_id")?.trim() || "";
  const sheetId = searchParams.get("sheet_id")?.trim() || undefined;
  const includeDismissed = searchParams.get("include_dismissed") === "1";

  const links = await listVaultLinksForUser(user!.id);
  const origin = env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "") || "";

  if (!vaultId) {
    const projectIds = [...new Set(links.map((l) => l.esi_project_id))];
    const titles = new Map<string, string>();
    if (projectIds.length > 0) {
      const supabase = await createSupabaseServerClient();
      const { data } = await supabase
        .from("projects")
        .select("id, title")
        .in("id", projectIds);
      for (const row of data ?? []) {
        titles.set(String(row.id), String(row.title ?? "Untitled vault"));
      }
    }

    const vaults = [];
    for (const link of links) {
      await backfillSealsFromMoments(user!.id, link.vault_id).catch(() => 0);
      const seals = await listEchoSeals(link.vault_id);
      vaults.push({
        vault_id: link.vault_id,
        esi_project_id: link.esi_project_id,
        esi_project_url: link.esi_project_url,
        title: titles.get(link.esi_project_id) ?? "Untitled vault",
        seal_count: seals.length,
        last_sealed_at: seals[0]?.sealed_at ?? null,
        last_seal_name: seals[0]?.name ?? null,
        sheets: [
          ...new Set(
            seals.map((s) => sheetLabel(s.sheet_id, s.sheet_path)).filter(Boolean)
          ),
        ],
      });
    }

    vaults.sort((a, b) => {
      const at = a.last_sealed_at ?? "";
      const bt = b.last_sealed_at ?? "";
      return bt.localeCompare(at);
    });

    return jsonOk(request, { vaults });
  }

  const link = links.find((l) => l.vault_id === vaultId);
  if (!link) {
    return jsonError(request, 403, {
      code: "forbidden",
      message: "Vault not linked to your account",
    });
  }

  await backfillSealsFromMoments(user!.id, vaultId).catch(() => 0);

  if (sealId || recordId) {
    const seal = sealId
      ? await getEchoSealById(sealId)
      : await getEchoSealByTip(vaultId, recordId);
    if (!seal || seal.vault_id !== vaultId) {
      return jsonError(request, 404, {
        code: "seal_not_found",
        message: "Seal not found on this vault",
      });
    }
    const moments = await listOooMoments(vaultId, seal.timeline_id);
    const under = momentsInSealSpan(moments, seal);
    const actions = sealActions({
      seal,
      projectUrl: link.esi_project_url,
      appOrigin: origin,
    });
    return jsonOk(request, {
      vault_id: vaultId,
      esi_project_id: link.esi_project_id,
      seal: {
        ...seal,
        sheet_label: sheetLabel(seal.sheet_id, seal.sheet_path),
        promise_copy: promiseCopy(seal.promise),
      },
      moments: under,
      actions,
    });
  }

  const seals = await listEchoSeals(vaultId, {
    includeDismissed,
    sheetId,
  });
  return jsonOk(request, {
    vault_id: vaultId,
    esi_project_id: link.esi_project_id,
    seals: seals.map((s) => ({
      ...s,
      sheet_label: sheetLabel(s.sheet_id, s.sheet_path),
      promise_copy: promiseCopy(s.promise),
    })),
  });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  const access = await requireOooBetaAccess(request, user?.id ?? null, user?.email);
  if (!access.ok) return access.response;

  let body: {
    vault_id?: string;
    tip_record_id?: string;
    record_id?: string;
    timeline_id?: string;
    sheet_id?: string;
    sheet_path?: string;
    name?: string;
    kind?: EchoSealKind;
    promise?: EchoSealPromise;
    span_from_record_id?: string | null;
    note?: string;
    actor?: string;
    pin_status?: "requested" | "core_pinned" | "esi_only" | "failed";
    core_marker_id?: string;
  };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON" });
  }

  const vaultId = body.vault_id?.trim();
  const tip = (body.tip_record_id ?? body.record_id)?.trim();
  const name = body.name?.trim();
  if (!vaultId || !tip || !name) {
    return jsonError(request, 400, {
      code: "invalid_seal",
      message: "vault_id, tip_record_id, and name required",
    });
  }
  const { assertSealNoteRequired } = await import("@/lib/projects/seal-note");
  const noteRaw = body.note?.trim() || name;
  const noteCheck = assertSealNoteRequired(noteRaw);
  if (!noteCheck.ok) {
    return jsonError(request, 400, {
      code: "seal_note_required",
      message: noteCheck.message || "Seal note required",
    });
  }

  const links = await listVaultLinksForUser(user!.id);
  const link = links.find((l) => l.vault_id === vaultId);
  if (!link) {
    return jsonError(request, 403, {
      code: "vault_not_linked",
      message: "Connect in Rhino first; vault must be linked to your Esi project",
    });
  }

    try {
    const seal = await upsertEchoSeal({
      user_id: user!.id,
      vault_id: vaultId,
      tip_record_id: tip,
      timeline_id: body.timeline_id,
      sheet_id: body.sheet_id ?? null,
      sheet_path: body.sheet_path ?? null,
      name,
      kind: body.kind,
      promise: body.promise,
      span_from_record_id: body.span_from_record_id,
      note: noteCheck.note,
      actor: body.actor ?? null,
      pin_status: body.pin_status,
      core_marker_id: body.core_marker_id ?? null,
    });
    // Ensure Time Machine vault chip sees history (moments → ooo_events).
    const { syncMomentsToChronicle } = await import("@/lib/db/ooo-chronicle-bridge");
    await syncMomentsToChronicle(link.esi_project_id, user!.id).catch(() => 0);
    return jsonOk(request, {
      ok: true,
      seal,
      esi_project_url: link.esi_project_url,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "seal_failed";
    return jsonError(request, 400, { code: "seal_failed", message: msg });
  }
}
