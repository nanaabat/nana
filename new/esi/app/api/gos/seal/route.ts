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
} from "@/lib/gos/types";

/** POST /api/gos/seal — create a GOS moment after all pieces are pooled. */
export async function POST(request: Request) {
  const parsed = await parseJsonBody(request);
  if (!parsed.ok) return parsed.response;

  const vaultId = String(parsed.body.vault_id || "").trim();
  const gate = await requireGosVaultWriter(vaultId);
  if (!gate.ok) return gate.response;

  try {
    const label = String(parsed.body.label || "").trim();
    const modeRaw = String(parsed.body.mode || GOS_MODE_SHEET_FILE).trim();
    const mode = modeRaw === GOS_MODE_HOST_DELTA ? GOS_MODE_HOST_DELTA : GOS_MODE_SHEET_FILE;
    const laneKey = String(parsed.body.lane_key || GOS_LANE_MAIN).trim() || GOS_LANE_MAIN;
    const parentMomentId = String(parsed.body.parent_moment_id || "").trim() || null;

    if (mode === GOS_MODE_HOST_DELTA) {
      const sheetKey = String(parsed.body.sheet_key || "").trim();
      const hostTool = String(parsed.body.host_tool || "").trim();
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
      const baseline =
        String(parsed.body.baseline_moment_id || "").trim() || null;
      const manifest = prepareGosHostDeltaManifest({
        sheet_key: sheetKey,
        host_tool: hostTool,
        document_key: documentKey,
        pieces,
        baseline_moment_id: baseline,
        host_payload: hostPayload,
      });

      const result = await createGosMoment({
        vaultId: gate.vaultId,
        actorUserId: gate.user.id,
        label,
        parentMomentId,
        laneKey,
        mode: GOS_MODE_HOST_DELTA,
        manifest,
      });

      // 200 even when concurrent: moment was saved on a lane (not a failed request).
      if (result.concurrent && result.concurrent_submit) {
        return NextResponse.json({
          ok: true,
          concurrent: true,
          moment: result.moment,
          ...result.concurrent_submit,
        });
      }
      return NextResponse.json({ ok: true, concurrent: false, moment: result.moment });
    }

    // Mode B: sheet_file (any CAD binary)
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

    const manifest = buildGosSheetManifest({
      sheet_key: sheetKey || originalFilename,
      original_filename: originalFilename,
      total_size: totalSize,
      chunk_size: Number.isFinite(chunk_size as number) ? (chunk_size as number) : null,
      file_blob_hash: fileBlobHash,
      chunks,
    });

    // If client omitted parent, attach current main tip (genesis if none).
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
    });

    if (result.concurrent && result.concurrent_submit) {
      return NextResponse.json({
        ok: true,
        concurrent: true,
        moment: result.moment,
        ...result.concurrent_submit,
      });
    }

    return NextResponse.json({ ok: true, concurrent: false, moment: result.moment });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Seal failed";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
