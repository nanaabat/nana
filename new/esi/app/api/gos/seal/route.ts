import { NextResponse } from "next/server";
import { enforceSheetSize, parseJsonBody, requireGosVaultWriter } from "@/lib/gos/http";
import { buildGosSheetManifest, createGosMoment } from "@/lib/gos/moment-store";
import type { GosChunkRef } from "@/lib/gos/types";

/** POST /api/gos/seal — create a GOS moment after all pieces are pooled. */
export async function POST(request: Request) {
  const parsed = await parseJsonBody(request);
  if (!parsed.ok) return parsed.response;

  const vaultId = String(parsed.body.vault_id || "").trim();
  const gate = await requireGosVaultWriter(vaultId);
  if (!gate.ok) return gate.response;

  try {
    const label = String(parsed.body.label || "").trim();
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
      chunkSizeRaw == null || chunkSizeRaw === ""
        ? null
        : Number(chunkSizeRaw);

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

    const parentMomentId = String(parsed.body.parent_moment_id || "").trim() || null;

    const moment = await createGosMoment({
      vaultId: gate.vaultId,
      ownerUserId: gate.user.id,
      label,
      parentMomentId,
      manifest,
    });

    return NextResponse.json({ ok: true, moment });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Seal failed";
    const status = /schema not available|Missing hashes|parent_moment/i.test(msg)
      ? 400
      : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}
