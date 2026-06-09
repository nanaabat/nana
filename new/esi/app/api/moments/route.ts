import { getCurrentUser } from "@/lib/auth/session";
import {
  attachMediaToMoment,
  createMomentForUser,
  listMomentsForUser,
  uploadMomentMedia,
} from "@/lib/db/profiles";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import type { MomentKind, MomentVisibility } from "@/types/profile";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });

  const visibility = new URL(request.url).searchParams.get("visibility") as MomentVisibility | null;

  try {
    const moments = await listMomentsForUser(
      user.id,
      visibility === "public" || visibility === "private" ? visibility : undefined
    );
    return jsonOk(request, { moments });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Failed to list moments";
    return jsonError(request, 500, { code: "moments_read_failed", message });
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });

  const contentType = request.headers.get("content-type") ?? "";

  try {
    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      const caption = String(form.get("caption") ?? "").trim();
      const visibility = (String(form.get("visibility") ?? "public") as MomentVisibility) || "public";
      const kind = (String(form.get("kind") ?? "live") as MomentKind) || "live";
      const projectId = String(form.get("projectId") ?? "").trim() || null;
      const file = form.get("file");

      if (!caption && !(file instanceof File)) {
        return jsonError(request, 400, {
          code: "invalid_moment",
          message: "Caption or media file is required",
        });
      }

      const draft = await createMomentForUser(user.id, {
        kind: file instanceof File ? "media" : kind,
        visibility: visibility === "private" ? "private" : "public",
        caption: caption || (visibility === "public" ? "Live moment" : "Behind the scenes"),
        projectId,
        mediaPath: null,
        mediaKind: null,
      });

      if (file instanceof File && file.size > 0) {
        const uploaded = await uploadMomentMedia(user.id, draft.id, file);
        const moment = await attachMediaToMoment(user.id, draft.id, uploaded.path, uploaded.kind);
        return jsonOk(request, { moment }, { status: 201 });
      }

      return jsonOk(request, { moment: draft }, { status: 201 });
    }

    const body = (await request.json()) as {
      caption?: string;
      visibility?: MomentVisibility;
      kind?: MomentKind;
      projectId?: string | null;
    };

    const caption = body.caption?.trim() ?? "";
    if (!caption) {
      return jsonError(request, 400, { code: "invalid_moment", message: "Caption is required" });
    }

    const moment = await createMomentForUser(user.id, {
      kind: body.kind ?? "live",
      visibility: body.visibility === "private" ? "private" : "public",
      caption,
      projectId: body.projectId ?? null,
    });

    return jsonOk(request, { moment }, { status: 201 });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Failed to create moment";
    return jsonError(request, 500, { code: "moment_create_failed", message });
  }
}
