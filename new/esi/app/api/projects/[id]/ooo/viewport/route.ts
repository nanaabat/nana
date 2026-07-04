import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { canOpenPr, getProjectRole } from "@/lib/db/project-access";
import { attachOooViewportCapture } from "@/lib/db/ooo-viewport-capture";

type RouteContext = { params: Promise<{ id: string }> };

/** Rhino viewport PNG — lightweight visual for time machine spindle. */
export async function POST(request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: projectId } = await context.params;
  const role = await getProjectRole(projectId, user.id);
  if (!canOpenPr(role)) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid multipart form data" }, { status: 400 });
  }

  const clientEventId = String(form.get("client_event_id") ?? "").trim();
  if (!clientEventId) {
    return NextResponse.json({ error: "client_event_id required" }, { status: 400 });
  }

  const previewFile = form.get("preview_file");
  if (!(previewFile instanceof File) || previewFile.size <= 0) {
    return NextResponse.json({ error: "preview_file required" }, { status: 400 });
  }

  const label = String(form.get("label") ?? "").trim() || null;
  const bytes = new Uint8Array(await previewFile.arrayBuffer());

  try {
    const result = await attachOooViewportCapture({
      projectId,
      userId: user.id,
      clientEventId,
      pngBytes: bytes,
      label,
    });
    return NextResponse.json({
      ok: true,
      client_event_id: clientEventId,
      storage_path: result.storagePath,
      preview_url: result.previewUrl,
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Viewport capture failed" },
      { status: 503 },
    );
  }
}
