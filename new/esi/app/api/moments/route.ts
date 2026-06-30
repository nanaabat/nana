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

    if (!caption) {
      return jsonError(request, 400, { code: "caption_required", message: "Caption is required" });
    }

    const moment = await createProfileMoment({
      userId: user.id,
      kind: kind as "media" | "project" | "live" | "behind",
      visibility: visibility === "private" ? "private" : "public",
      caption,
      projectId,
    });

    return jsonOk(request, { moment }, { status: 201 });
  } catch (e) {
    return jsonError(request, 503, {
      code: "moment_create_failed",
      message: e instanceof Error ? e.message : "Could not create moment",
    });
  }
}
