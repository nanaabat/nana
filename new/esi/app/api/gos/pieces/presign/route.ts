import { NextResponse } from "next/server";
import { enforceSheetSize, parseJsonBody, requireGosVaultWriter } from "@/lib/gos/http";
import { gosPresignPieceUpload } from "@/lib/gos/piece-store";
import { assertSha256Hex } from "@/lib/gos/sheet-key";
import { GOS_HASH_ALGO } from "@/lib/gos/types";

/** POST /api/gos/pieces/presign — signed upload URL, or exists:true if already pooled. */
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
    // Piece size may be a chunk; allow up to plan max sheet size per piece too.
    if (sizeErr) return sizeErr;

    const mimeType =
      String(parsed.body.mime_type || "application/octet-stream").trim() ||
      "application/octet-stream";

    const result = await gosPresignPieceUpload({
      ownerUserId: gate.user.id,
      piece: {
        hash_algo: GOS_HASH_ALGO,
        blob_hash: blobHash,
        byte_size: byteSize,
        mime_type: mimeType,
      },
    });

    if (result.exists) {
      return NextResponse.json({
        exists: true,
        supports_direct_upload: true,
        object: result.object,
      });
    }

    return NextResponse.json({
      exists: false,
      supports_direct_upload: true,
      bucket: result.bucket,
      path: result.path,
      signedUrl: result.signedUrl,
      token: result.token,
      mime_type: result.mime_type,
      byte_size: result.byte_size,
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Presign failed" },
      { status: 400 }
    );
  }
}
