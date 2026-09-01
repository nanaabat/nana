import { NextResponse } from "next/server";
import { enforceSheetSize, parseJsonBody, requireGosVaultWriter } from "@/lib/gos/http";
import { prepareGosHostDeltaManifest } from "@/lib/gos/host-delta";
import {
  buildGosSheetManifest,
  createGosMoment,
  getGosHeadMoment,
} from "@/lib/gos/moment-store";
import {
  GOS_LANE_MAIN,
  GOS_MODE_HOST_DELTA,
  GOS_MODE_SHEET_FILE,
  type GosChunkRef,
  type GosManifest,
} from "@/lib/gos/types";
import {
  buildGosCollabStamp,
  buildSealResponse,
  normalizeSealKind,
  normalizeSealTool,
  resolveSealLane,
} from "@/lib/gos/collab-seal";
import { advanceOpenPinupTip } from "@/lib/db/pinups";
import { parseSheetThreadInput } from "@/lib/vault/sheet-thread";

function withCollab(manifest: GosManifest, stamp: ReturnType<typeof buildGosCollabStamp>): GosManifest {
  return { ...manifest, collab: stamp } as GosManifest;
}

/** POST /api/gos/seal — create a GOS moment after all pieces are pooled. */
export async function POST(request: Request) {
  const parsed = await parseJsonBody(request);
  if (!parsed.ok) return parsed.response;

  const vaultId = String(parsed.body.vault_id || "").trim();
  const gate = await requireGosVaultWriter(vaultId);
  if (!gate.ok) return gate.response;

  try {
    const label = String(parsed.body.label || parsed.body.note || "").trim();
    const { assertSealNoteRequired } = await import("@/lib/projects/seal-note");
    const noteCheck = assertSealNoteRequired(label);
    if (!noteCheck.ok) {
      return NextResponse.json(
        { error: noteCheck.message || "Seal note required", code: "seal_note_required" },
        { status: 400 }
      );
    }
    const modeRaw = String(parsed.body.mode || GOS_MODE_SHEET_FILE).trim();
    const mode = modeRaw === GOS_MODE_HOST_DELTA ? GOS_MODE_HOST_DELTA : GOS_MODE_SHEET_FILE;
    const laneResolved = resolveSealLane({
      role: gate.role,
      requestedLaneKey: String(parsed.body.lane_key || "").trim() || null,
      actorUserId: gate.user.id,
    });
    if (!laneResolved.ok) {
      return NextResponse.json(
        { error: laneResolved.error, code: laneResolved.code },
        { status: laneResolved.status }
      );
    }
    const laneKey = laneResolved.lane_key;
    const parentMomentId = String(parsed.body.parent_moment_id || "").trim() || null;
    const tool = normalizeSealTool(String(parsed.body.tool || parsed.body.host_tool || "").trim() || null);
    const sealKind = normalizeSealKind(String(parsed.body.seal_kind || parsed.body.kind || "work"));
    const pinupId = String(parsed.body.pinup_id || "").trim() || null;
    const sheetThread = parseSheetThreadInput(parsed.body);
    const stamp = buildGosCollabStamp({
      role: gate.role,
      tool,
      sealKind,
      pinupId,
    });

    const respond = async (
      result: Awaited<ReturnType<typeof createGosMoment>>,
      sheetKey: string
    ) => {
      const main = await getGosHeadMoment({
        vaultId: gate.vaultId,
        sheetKey,
        laneKey: GOS_LANE_MAIN,
      }).catch(() => null);
      const advanced = await advanceOpenPinupTip({
        vaultId: gate.vaultId,
        sheetKey,
        laneKey: result.moment.lane_key,
        newMomentId: result.moment.id,
      }).catch(() => null);
      const payload = buildSealResponse({
        momentId: result.moment.id,
        sheetKey,
        laneKey: result.moment.lane_key,
        parentMomentId: result.moment.parent_moment_id,
        actorRoleAtSeal: stamp.actor_role_at_seal,
        sealKind: stamp.seal_kind,
        concurrent: result.concurrent,
        yourLaneKey: result.concurrent && result.concurrent_submit
          ? result.concurrent_submit.your_lane_key
          : result.moment.lane_key,
        mainHeadId: main?.id ?? null,
        pinupId: stamp.pinup_id,
        role: gate.role,
        extra: {
          ok: true,
          moment: result.moment,
          tool: stamp.tool,
          assigned_personal_lane: laneResolved.assigned_personal,
          pinup_tip_advanced: Boolean(advanced?.updated),
          look_again: advanced && advanced.updated > 0 ? advanced.look_again : null,
          ...(result.concurrent && result.concurrent_submit ? result.concurrent_submit : {}),
        },
      });
      void import("@/lib/projects/vault-chain-seal").then(({ postVaultSealToGroupChain }) =>
        postVaultSealToGroupChain({
          projectId: gate.vaultId,
          actor: gate.user,
          sheetKey,
          sealLabel: label,
          laneKey: result.moment.lane_key,
        }).catch(() => null)
      );
      return NextResponse.json(payload);
    };

    if (mode === GOS_MODE_HOST_DELTA) {
      const sheetKey = String(parsed.body.sheet_key || "").trim();
      const hostTool = String(parsed.body.host_tool || tool || "").trim();
      const documentKey = String(parsed.body.document_key || sheetKey).trim();
      const rawPieces = parsed.body.pieces ?? parsed.body.chunks;
      if (!Array.isArray(rawPieces) || !rawPieces.length) {
        return NextResponse.json({ error: "pieces array is required for host_delta" }, { status: 400 });
      }
      const pieces: GosChunkRef[] = rawPieces.map((c, i) => {
        const row = (c && typeof c === "object" ? c : {}) as Record<string, unknown>;
        return {
          index: Number(row.index ?? i),
          blob_hash: String(row.blob_hash || "").trim().toLowerCase(),
          byte_size: Number(row.byte_size ?? 0),
          kind: "geometry",
        };
      });
      const hostPayload =
        parsed.body.host_payload && typeof parsed.body.host_payload === "object"
          ? (parsed.body.host_payload as Record<string, unknown>)
          : null;
      const baseline = String(parsed.body.baseline_moment_id || "").trim() || null;
      const manifest = withCollab(
        prepareGosHostDeltaManifest({
          sheet_key: sheetKey,
          host_tool: hostTool,
          document_key: documentKey,
          pieces,
          baseline_moment_id: baseline,
          host_payload: hostPayload,
        }),
        stamp
      );

      const result = await createGosMoment({
        vaultId: gate.vaultId,
        actorUserId: gate.user.id,
        label,
        parentMomentId,
        laneKey,
        mode: GOS_MODE_HOST_DELTA,
        manifest,
        thread: sheetThread,
      });
      return respond(result, sheetKey);
    }

    const sheetKey = String(parsed.body.sheet_key || parsed.body.original_filename || "").trim();
    const originalFilename = String(
      parsed.body.original_filename || sheetKey || "sheet.bin"
    ).trim();
    const totalSize = Number(parsed.body.total_size ?? 0);
    const sizeErr = enforceSheetSize(gate.plan, totalSize);
    if (sizeErr) return sizeErr;

    const fileBlobHash = String(parsed.body.file_blob_hash || "").trim();
    const chunkSizeRaw = parsed.body.chunk_size;
    const chunk_size =
      chunkSizeRaw == null || chunkSizeRaw === "" ? null : Number(chunkSizeRaw);

    const rawChunks = parsed.body.chunks;
    if (!Array.isArray(rawChunks) || !rawChunks.length) {
      return NextResponse.json({ error: "chunks array is required" }, { status: 400 });
    }

    const chunks: GosChunkRef[] = rawChunks.map((c, i) => {
      const row = (c && typeof c === "object" ? c : {}) as Record<string, unknown>;
      const index = Number(row.index ?? i);
      const blob_hash = String(row.blob_hash || "").trim().toLowerCase();
      const byte_size = Number(row.byte_size ?? 0);
      const kindRaw = String(row.kind || "").trim();
      const kind =
        kindRaw === "sheet_whole" || kindRaw === "geometry" || kindRaw === "sheet_chunk"
          ? kindRaw
          : byte_size > 0 && rawChunks.length === 1
            ? "sheet_whole"
            : "sheet_chunk";
      return { index, blob_hash, byte_size, kind };
    });

    const manifest = withCollab(
      buildGosSheetManifest({
        sheet_key: sheetKey || originalFilename,
        original_filename: originalFilename,
        total_size: totalSize,
        chunk_size: Number.isFinite(chunk_size as number) ? (chunk_size as number) : null,
        file_blob_hash: fileBlobHash,
        chunks,
      }),
      stamp
    );

    let parent = parentMomentId;
    if (!parent) {
      const head = await getGosHeadMoment({
        vaultId: gate.vaultId,
        sheetKey: manifest.sheet_key,
        laneKey,
      });
      parent = head?.id ?? null;
    }

    const result = await createGosMoment({
      vaultId: gate.vaultId,
      actorUserId: gate.user.id,
      label,
      parentMomentId: parent,
      laneKey,
      mode: GOS_MODE_SHEET_FILE,
      manifest,
      thread: sheetThread,
    });
    return respond(result, manifest.sheet_key);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Seal failed";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
