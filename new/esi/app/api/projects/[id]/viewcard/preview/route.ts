import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { canAccessProjectChronicle } from "@/lib/db/public-chronicle";
import {
  loadManualVaultViewcardPng,
  resolveManualVaultViewcardFace,
} from "@/lib/chronicle/vault-viewcard-manual";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { signedIi1S3MediaGetUrl } from "@/lib/media/ii1-s3-media";

type RouteContext = { params: Promise<{ id: string }> };

/** Same-origin still, or a signed play URL for video (phones cannot buffer MP4 through Vercel). */
export async function GET(request: Request, context: RouteContext) {
  const { id: projectId } = await context.params;
  if (!projectId?.trim()) {
    return new NextResponse("Project id required", { status: 400 });
  }

  const user = await getCurrentUser();
  const allowed = await canAccessProjectChronicle(projectId, user?.id ?? null);
  if (!allowed) {
    return new NextResponse(user ? "Not found" : "Unauthorized", {
      status: user ? 404 : 401,
    });
  }

  const wantPlay = new URL(request.url).searchParams.get("play") === "1";
  const meta = await resolveManualVaultViewcardFace(projectId);
  if (!meta) return new NextResponse("Viewcard not found", { status: 404 });

  if (wantPlay || meta.kind === "video") {
    try {
      const playUrl = await signedIi1S3MediaGetUrl(meta.objectKey);
      if (wantPlay) {
        return NextResponse.json(
          { playUrl, kind: meta.kind, mime: meta.contentType },
          { headers: { "Cache-Control": "private, max-age=60" } },
        );
      }
      return NextResponse.redirect(playUrl, 302);
    } catch {
      return new NextResponse("Viewcard not found", { status: 404 });
    }
  }

  const face = await loadManualVaultViewcardPng(projectId);
  if (!face) return new NextResponse("Viewcard not found", { status: 404 });

  let cacheControl = "private, max-age=120";
  const admin = createSupabaseServiceRoleClient();
  if (admin) {
    const { data: project } = await admin
      .from("projects")
      .select("visibility")
      .eq("id", projectId)
      .maybeSingle();
    const vis = String(project?.visibility || "");
    if (vis === "public" || vis === "unlisted") {
      cacheControl = "public, max-age=300, stale-while-revalidate=600";
    }
  }

  return new NextResponse(Buffer.from(face.bytes), {
    status: 200,
    headers: {
      "Content-Type": face.contentType,
      "Cache-Control": cacheControl,
    },
  });
}
