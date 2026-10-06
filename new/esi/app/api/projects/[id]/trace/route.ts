import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { canAccessProjectChronicle } from "@/lib/db/public-chronicle";
import {
  createProjectVaultTrace,
  getProjectTraceCount,
  listProjectVaultTraces,
} from "@/lib/db/vault-engagement";
import {
  ii1MediaS3Configured,
} from "@/lib/media/ii1-s3-media";
import {
  presignVaultTraceOverlay,
  uploadVaultTraceOverlay,
} from "@/lib/chronicle/vault-trace-overlay";

/** GET: recent Trace comments on a vault. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: "Project ID required" }, { status: 400 });
  }
  try {
    const user = await getCurrentUser();
    if (!(await canAccessProjectChronicle(id, user?.id))) return NextResponse.json({ error: "Vault not found" }, { status: 404 });
    const surface = new URL(request.url).searchParams.get("surface");
    const pinupOnly = surface === "pinup";
    const [listed, trace_count] = await Promise.all([
      listProjectVaultTraces(id, pinupOnly ? 80 : 40),
      getProjectTraceCount(id),
    ]);
    const traces = pinupOnly
      ? listed.filter((t) => String(t.overlay?.surface || "") === "pinup")
      : listed;
    return NextResponse.json({
      ok: true,
      traces,
      trace_count: Math.max(trace_count, traces.length),
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Could not load traces";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

/**
 * POST: leave a Trace (text and/or tracing-paper overlay).
 * - JSON: { body, overlay }
 * - multipart: body + overlay file (PNG) OR mode=presign JSON for large overlays
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: "Project ID required" }, { status: 400 });
  }

  const contentType = request.headers.get("content-type") || "";

  try {
    if (!(await canAccessProjectChronicle(id, user.id))) return NextResponse.json({ error: "Vault not found" }, { status: 404 });
    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      const bodyText = String(form.get("body") || "").trim();
      const file = form.get("overlay");
      let overlay: Record<string, unknown> = {};
      const metaRaw = form.get("overlay_meta");
      if (typeof metaRaw === "string" && metaRaw.trim()) {
        try {
          overlay = JSON.parse(metaRaw) as Record<string, unknown>;
        } catch {
          overlay = {};
        }
      }
      if (file instanceof File && file.size > 0) {
        if (!ii1MediaS3Configured()) {
          return NextResponse.json({ error: "Trace storage is not configured" }, { status: 503 });
        }
        const bytes = new Uint8Array(await file.arrayBuffer());
        const uploaded = await uploadVaultTraceOverlay({
          projectId: id,
          userId: user.id,
          bytes,
          contentType: file.type || "image/png",
        });
        overlay = {
          ...overlay,
          overlay_url: uploaded.previewUrl,
          overlay_ref: uploaded.mediaRef,
          overlay_key: uploaded.objectKey,
        };
      }
      const trace = await createProjectVaultTrace({
        projectId: id,
        userId: user.id,
        body: bodyText || "Trace",
        overlay,
      });
      const trace_count = await getProjectTraceCount(id);
      return NextResponse.json({ ok: true, trace, trace_count });
    }

    const body = (await request.json().catch(() => ({}))) as {
      body?: string;
      overlay?: Record<string, unknown>;
      mode?: string;
      content_type?: string;
      object_key?: string;
      media_ref?: string;
      preview_url?: string;
    };

    if (body.mode === "presign") {
      if (!ii1MediaS3Configured()) {
        return NextResponse.json({ error: "Trace storage is not configured" }, { status: 503 });
      }
      const signed = await presignVaultTraceOverlay({
        projectId: id,
        userId: user.id,
        contentType: body.content_type || "image/png",
      });
      return NextResponse.json({ ok: true, mode: "presign", ...signed });
    }

    if (body.mode === "complete") {
      const overlay: Record<string, unknown> = {
        ...(body.overlay && typeof body.overlay === "object" ? body.overlay : {}),
        overlay_url: body.preview_url || null,
        overlay_ref: body.media_ref || null,
        overlay_key: body.object_key || null,
      };
      const trace = await createProjectVaultTrace({
        projectId: id,
        userId: user.id,
        body: String(body.body || "").trim() || "Trace",
        overlay,
      });
      const trace_count = await getProjectTraceCount(id);
      return NextResponse.json({ ok: true, trace, trace_count });
    }

    const trace = await createProjectVaultTrace({
      projectId: id,
      userId: user.id,
      body: String(body.body || "").trim() || (body.overlay ? "Trace" : ""),
      overlay: body.overlay,
    });
    const trace_count = await getProjectTraceCount(id);
    return NextResponse.json({ ok: true, trace, trace_count });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Could not save trace";
    const status = /required|Cannot trace|Empty|Overlay|Parent Trace/i.test(msg) ? 400 : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}

