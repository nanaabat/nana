import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getProjectRole } from "@/lib/db/project-access";
import { uploadManualVaultViewcard } from "@/lib/chronicle/vault-viewcard-manual";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

/**
 * Owner sets vault viewcard still manually (Pinterest face).
 * Multipart: still_file (image/*).
 */
export async function POST(request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: projectId } = await context.params;
  if (!projectId?.trim()) {
    return NextResponse.json({ error: "Project id required" }, { status: 400 });
  }

  let role;
  try {
    role = await getProjectRole(projectId, user.id);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Could not resolve vault access" },
      { status: 500 },
    );
  }
  if (role !== "owner") {
    return NextResponse.json({ error: "Only the owner can set the vault face" }, { status: 403 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid multipart form data" }, { status: 400 });
  }

  const file = form.get("still_file") ?? form.get("file");
  if (!(file instanceof File) || file.size <= 0) {
    return NextResponse.json({ error: "still_file required" }, { status: 400 });
  }

  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const result = await uploadManualVaultViewcard({
      projectId,
      bytes,
      contentType: file.type || "image/jpeg",
    });
    return NextResponse.json({
      ok: true,
      cover_preview_url: result.previewUrl,
      cover_record_id: "manual",
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Upload failed" },
      { status: 400 },
    );
  }
}
