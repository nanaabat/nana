import { NextResponse } from "next/server";
import {
  isOooDisplayMesh,
  sha256Hex,
  uniqueMeshHashes,
} from "@/lib/chronicle/display-mesh-cas";
import { ensureDisplayMesh, missingDisplayMeshes } from "@/lib/db/display-mesh-store";
import { requireCadProjectWrite } from "@/lib/ooo/cad-vault-actor";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

function parseMeshBytes(raw: unknown): Uint8Array | null {
  const b64 = String(raw ?? "").trim();
  if (!b64) return null;
  try {
    const bytes = Uint8Array.from(Buffer.from(b64, "base64"));
    if (!isOooDisplayMesh(bytes)) return null;
    return bytes;
  } catch {
    return null;
  }
}

/**
 * Content-addressed display meshes for Seal orbit.
 * `{ hashes }` reports which blobs are already in this vault.
 * `{ blobs }` stores only hashes that are not here yet.
 */
export async function POST(request: Request, context: RouteContext) {
  const { id: projectId } = await context.params;
  const gate = await requireCadProjectWrite(projectId);
  if (!gate.ok) {
    return NextResponse.json({ error: gate.message }, { status: gate.status });
  }

  let body: Record<string, unknown> = {};
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const stored: string[] = [];
  const blobs = Array.isArray(body.blobs) ? body.blobs.slice(0, 64) : [];
  try {
    for (const item of blobs) {
      if (!item || typeof item !== "object") continue;
      const bytes = parseMeshBytes((item as Record<string, unknown>).mesh_base64);
      if (!bytes) continue;
      const hash = sha256Hex(bytes);
      const ok = await ensureDisplayMesh(projectId, hash, bytes);
      if (ok) stored.push(hash);
    }
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Mesh store failed" },
      { status: 503 },
    );
  }

  const asked = uniqueMeshHashes(
    (Array.isArray(body.hashes) ? body.hashes : [])
      .slice(0, 64)
      .map((hash) => ({ hash: String(hash || "") })),
  );
  const missing = await missingDisplayMeshes(
    projectId,
    asked.filter((hash) => !stored.includes(hash)),
  );

  return NextResponse.json({ ok: true, stored, missing });
}
