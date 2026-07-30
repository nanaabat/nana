import { NextResponse } from "next/server";
import { enforceSheetSize, parseJsonBody, requireGosVaultWriter } from "@/lib/gos/http";
import { gosCompletePieceUpload } from "@/lib/gos/piece-store";
import { assertSha256Hex } from "@/lib/gos/sheet-key";
import { GOS_HASH_ALGO } from "@/lib/gos/types";

/** POST /api/gos/pieces/complete — register CAS row after direct upload. */
export async function POST(request: Request) {
  const parsed = await parseJsonBody(request);
  if (!parsed.ok) return parsed.response;

  const vaultId = String(parsed.body.vault_id || "").trim();
  const gate = await requireGosVaultWriter(vaultId);
  if (!gate.ok) return gate.response;

  try {
    const blobHash = assertSha256Hex(String(parsed.body.blob_hash || ""));
    const byteSize = Number(parsed.body.byte_size ?? 0);
    const sizeErr = enforceSheetSize(gate.plan, byteSize);
    if (sizeErr) return sizeErr;

    const mimeType =
      String(parsed.body.mime_type || "application/octet-stream").trim() ||
      "application/octet-stream";

    const result = await gosCompletePieceUpload({
      ownerUserId: gate.user.id,
      piece: {
        hash_algo: GOS_HASH_ALGO,
        blob_hash: blobHash,
        byte_size: byteSize,
        mime_type: mimeType,
      },
    });

    return NextResponse.json({
      ok: true,
      already_registered: result.already_registered,
      cas_object_id: result.cas_object_id,
      storage_path: result.storage_path,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Complete failed";
    const status = /not found in storage|does not match/i.test(msg) ? 400 : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}
