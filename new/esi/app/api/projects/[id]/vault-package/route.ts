import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { buildVaultPackageManifest } from "@/lib/ooo/vault-package";
import {
  isProjectMemorySchemaRelatedError,
  projectMemorySchemaErrorUserMessage,
} from "@/lib/utils/db-setup";

/**
 * GET /api/projects/[id]/vault-package
 * Manifest for Download vault / Desk pull (per-sheet URLs; no fat zip).
 * LAW: any vault member may download the package.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  if (!id?.trim()) {
    return NextResponse.json({ error: "Project ID required" }, { status: 400 });
  }

  const url = new URL(request.url);
  const laneKey = String(url.searchParams.get("lane_key") || "main").trim() || "main";
  // v1: main only (branch package later).
  if (laneKey !== "main") {
    return NextResponse.json(
      { error: "Vault package v1 supports lane_key=main only." },
      { status: 400 },
    );
  }

  try {
    const manifest = await buildVaultPackageManifest(id.trim(), user.id, {
      laneKey,
      email: user.email,
    });
    if (!manifest) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    return NextResponse.json(manifest, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (e) {
    const raw = e instanceof Error ? e.message : "Failed to build vault package";
    const message = isProjectMemorySchemaRelatedError(raw)
      ? projectMemorySchemaErrorUserMessage("try again")
      : raw;
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
