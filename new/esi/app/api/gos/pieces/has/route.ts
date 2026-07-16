import { NextResponse } from "next/server";
import { parseJsonBody, requireGosVaultWriter } from "@/lib/gos/http";
import { gosLookupPiece } from "@/lib/gos/piece-store";
import { assertSha256Hex } from "@/lib/gos/sheet-key";

/** POST /api/gos/pieces/has — is this piece already in the owner's GOS pool? */
export async function POST(request: Request) {
  const parsed = await parseJsonBody(request);
  if (!parsed.ok) return parsed.response;

  const vaultId = String(parsed.body.vault_id || "").trim();
  const gate = await requireGosVaultWriter(vaultId);
  if (!gate.ok) return gate.response;

  try {
    const blobHash = assertSha256Hex(String(parsed.body.blob_hash || ""));
    const byteSize = Number(parsed.body.byte_size ?? 0);
    const result = await gosLookupPiece({
      ownerUserId: gate.user.id,
      blobHash,
      byteSize: byteSize > 0 ? byteSize : undefined,
    });
    if (!result.exists) {
      return NextResponse.json({ exists: false, supports_hash_ref: true });
    }
    return NextResponse.json({
      exists: true,
      supports_hash_ref: true,
      object: result.object,
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Lookup failed" },
      { status: 400 }
    );
  }
}
