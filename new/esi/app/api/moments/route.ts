import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import {
  createProfileMoment,
  ensureProfileForUser,
  listMomentsForUser,
} from "@/lib/db/profiles";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }

  try {
    const moments = await listMomentsForUser(user.id);
    return jsonOk(request, { moments });
  } catch (e) {
    return jsonError(request, 503, {
      code: "moments_failed",
      message: e instanceof Error ? e.message : "Could not load moments",
    });
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }

  try {
    await ensureProfileForUser(user);
    const form = await request.formData();
    const caption = String(form.get("caption") ?? "").trim();
    const visibility = String(form.get("visibility") ?? "public");
    const kind = String(form.get("kind") ?? "media");
    const projectId = form.get("projectId") ? String(form.get("projectId")) : undefined;
    const mediaObjectPosition = String(form.get("mediaObjectPosition") ?? "50% 50%").trim();
    const viewRatioRaw = String(form.get("viewRatio") ?? "").trim();
    const viewRatio =
      viewRatioRaw === "portrait" ||
      viewRatioRaw === "landscape" ||
      viewRatioRaw === "story"
        ? viewRatioRaw
        : undefined;
    const file = form.get("file");

    if (!caption) {
      return jsonError(request, 400, { code: "caption_required", message: "Caption is required" });
    }

    let mediaUrl: string | undefined;
    let mediaKind: "photo" | "video" | "pdf" | undefined;

    if (file instanceof File && file.size > 0) {
      const mime = file.type || "application/octet-stream";
      const isPdf = mime === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
      const maxBytes = isPdf ? 8 * 1024 * 1024 : 2 * 1024 * 1024;
      if (file.size > maxBytes) {
        return jsonError(request, 400, {
          code: "file_too_large",
          message: isPdf ? "PDF must be under 8 MB." : "Media must be under 2 MB.",
        });
      }
      const buffer = Buffer.from(await file.arrayBuffer());
      mediaUrl = `data:${mime};base64,${buffer.toString("base64")}`;
      mediaKind = isPdf ? "pdf" : mime.startsWith("video/") ? "video" : "photo";
    }

    const moment = await createProfileMoment({
      userId: user.id,
      kind: mediaUrl ? "media" : (kind as "media" | "project" | "live" | "behind"),
      visibility: visibility === "private" ? "private" : "public",
      caption,
      projectId,
      mediaUrl,
      mediaKind,
      mediaObjectPosition,
      viewRatio,
    });

    return jsonOk(request, { moment }, { status: 201 });
  } catch (e) {
    return jsonError(request, 503, {
      code: "moment_create_failed",
      message: e instanceof Error ? e.message : "Could not create moment",
    });
  }
}
