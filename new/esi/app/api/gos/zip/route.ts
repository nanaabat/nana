import { NextResponse } from "next/server";
import { enforceSheetSize, parseJsonBody, requireGosVaultWriter } from "@/lib/gos/http";
import { prepareGosHostDeltaManifest } from "@/lib/gos/host-delta";
import {
  buildGosSheetManifest,
  createGosMoment,
  getGosHeadMoment,
  getGosMomentById,
} from "@/lib/gos/moment-store";
import {
  GOS_LANE_MAIN,
  GOS_MODE_HOST_DELTA,
  GOS_MODE_SHEET_FILE,
  type GosChunkRef,
} from "@/lib/gos/types";
import {
  assertGosZipOursIsTip,
  assertGosZipSameSheet,
  attachZipToHostPayload,
  buildGosZipRecord,
  parseGosZipOps,
} from "@/lib/gos/zip";
import { normalizeGosLaneKey } from "@/lib/gos/lanes";

/**
 * POST /api/gos/zip: accept a human Zip on one sheet, Seal post-merge geometry onto into_lane.
 *
 * Host must have already applied ops (preview → accept). Body carries resulting pieces/chunks.
 * Same sheet_key only. GOS never invents merge geometry.
 */
export async function POST(request: Request) {
  const parsed = await parseJsonBody(request);
  if (!parsed.ok) return parsed.response;

  const vaultId = String(parsed.body.vault_id || "").trim();
  const gate = await requireGosVaultWriter(vaultId);
  if (!gate.ok) return gate.response;

  try {
    const oursMomentId = String(parsed.body.ours_moment_id || "").trim();
    const theirsMomentId = String(parsed.body.theirs_moment_id || "").trim();
    if (!oursMomentId || !theirsMomentId) {
      return NextResponse.json(
        { error: "ours_moment_id and theirs_moment_id are required", code: "ZIP_BAD_MOMENT" },
        { status: 400 }
      );
    }

    const ours = await getGosMomentById({ momentId: oursMomentId, vaultId: gate.vaultId });
    const theirs = await getGosMomentById({ momentId: theirsMomentId, vaultId: gate.vaultId });
    if (!ours || !theirs) {
      return NextResponse.json(
        { error: "ours_moment_id or theirs_moment_id not found in this vault", code: "ZIP_BAD_MOMENT" },
        { status: 404 }
      );
    }

    const sheetKeyHint = String(parsed.body.sheet_key || "").trim() || null;
    let sheetKey: string;
    try {
      ({ sheet_key: sheetKey } = assertGosZipSameSheet({
        ours,
        theirs,
        vaultId: gate.vaultId,
        sheetKey: sheetKeyHint,
      }));
    } catch (e) {
      const code = (e as { code?: string }).code || "ZIP_CROSS_SHEET";
      return NextResponse.json(
        { error: e instanceof Error ? e.message : "Zip same-sheet check failed", code },
        { status: 400 }
      );
    }

    const intoLaneKey = normalizeGosLaneKey(
      String(parsed.body.into_lane_key || GOS_LANE_MAIN).trim() || GOS_LANE_MAIN
    );
    const fromLaneKey = normalizeGosLaneKey(
      String(parsed.body.from_lane_key || theirs.lane_key).trim() || theirs.lane_key
    );

    const intoTip = await getGosHeadMoment({
      vaultId: gate.vaultId,
      sheetKey,
      laneKey: intoLaneKey,
    });
    try {
      assertGosZipOursIsTip({
        oursMomentId,
        intoTip,
        intoLaneKey,
      });
    } catch (e) {
      const tipId = intoTip?.id ?? null;
      return NextResponse.json(
        {
          error: e instanceof Error ? e.message : "Zip tip check failed",
          code: "ZIP_STALE_OURS",
          into_tip_id: tipId,
          into_lane_key: intoLaneKey,
        },
        { status: 409 }
      );
    }

    const ops = parseGosZipOps(parsed.body.ops);
    const hostToolRaw = String(parsed.body.host_tool || "").trim();
    const zip = buildGosZipRecord({
      sheet_key: sheetKey,
      ours_moment_id: oursMomentId,
      theirs_moment_id: theirsMomentId,
      from_lane_key: fromLaneKey,
      into_lane_key: intoLaneKey,
      host_tool: hostToolRaw || null,
      ops,
      accepted_at: String(parsed.body.accepted_at || "").trim() || null,
    });

    const label =
      String(parsed.body.label || "").trim() ||
      `Zip ${fromLaneKey} → ${intoLaneKey} (${sheetKey})`;
    const modeRaw = String(parsed.body.mode || GOS_MODE_SHEET_FILE).trim();
    const mode = modeRaw === GOS_MODE_HOST_DELTA ? GOS_MODE_HOST_DELTA : GOS_MODE_SHEET_FILE;

    if (mode === GOS_MODE_HOST_DELTA) {
      const hostTool = hostToolRaw || "rhino";
      const documentKey = String(parsed.body.document_key || sheetKey).trim();
      const rawPieces = parsed.body.pieces ?? parsed.body.chunks;
      if (!Array.isArray(rawPieces) || !rawPieces.length) {
        return NextResponse.json(
          { error: "pieces array is required for host_delta Zip (post-merge geometry)", code: "ZIP_NO_GEOMETRY" },
          { status: 400 }
        );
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
      const extraPayload =
        parsed.body.host_payload && typeof parsed.body.host_payload === "object"
          ? (parsed.body.host_payload as Record<string, unknown>)
          : null;
      const host_payload = attachZipToHostPayload(extraPayload, zip);
      const baseline =
        String(parsed.body.baseline_moment_id || oursMomentId).trim() || oursMomentId;
      const manifest = prepareGosHostDeltaManifest({
        sheet_key: sheetKey,
        host_tool: hostTool,
        document_key: documentKey,
        pieces,
        baseline_moment_id: baseline,
        host_payload,
      });

      const result = await createGosMoment({
        vaultId: gate.vaultId,
        actorUserId: gate.user.id,
        label,
        parentMomentId: oursMomentId,
        laneKey: intoLaneKey,
        mode: GOS_MODE_HOST_DELTA,
        manifest,
      });

      return zipResponse(result, zip);
    }

    // Mode B: whole-file post-merge (Rhino save → Seal). Geometry must be present.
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
      return NextResponse.json(
        {
          error: "chunks array is required for sheet_file Zip (post-merge geometry)",
          code: "ZIP_NO_GEOMETRY",
        },
        { status: 400 }
      );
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

    const manifest = buildGosSheetManifest({
      sheet_key: sheetKey,
      original_filename: originalFilename,
      total_size: totalSize,
      chunk_size: Number.isFinite(chunk_size as number) ? (chunk_size as number) : null,
      file_blob_hash: fileBlobHash,
      chunks,
      zip,
    });

    const result = await createGosMoment({
      vaultId: gate.vaultId,
      actorUserId: gate.user.id,
      label,
      parentMomentId: oursMomentId,
      laneKey: intoLaneKey,
      mode: GOS_MODE_SHEET_FILE,
      manifest,
    });

    return zipResponse(result, zip);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Zip failed";
    const code = (e as { code?: string }).code;
    return NextResponse.json(
      { error: msg, ...(code ? { code } : {}) },
      { status: 400 }
    );
  }
}

function zipResponse(
  result: Awaited<ReturnType<typeof createGosMoment>>,
  zip: ReturnType<typeof buildGosZipRecord>
) {
  if (result.concurrent && result.concurrent_submit) {
    return NextResponse.json({
      ok: true,
      zip: true,
      concurrent: true,
      moment: result.moment,
      zip_record: zip,
      ...result.concurrent_submit,
    });
  }
  return NextResponse.json({
    ok: true,
    zip: true,
    concurrent: false,
    moment: result.moment,
    zip_record: zip,
  });
}
