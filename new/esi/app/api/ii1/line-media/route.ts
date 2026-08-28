import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { randomUUID } from "node:crypto";

export const maxDuration = 60;

const BUCKET = "moment-media";
const MAX_BYTES = 6 * 1024 * 1024;

/** POST multipart `file` image → store under line-attach/ and return a media URL for DM bodies. */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Sign in to attach media" });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return jsonError(request, 400, { code: "invalid_form", message: "Expected multipart form" });
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return jsonError(request, 400, { code: "file_required", message: "file required" });
  }
  if (!file.type.startsWith("image/")) {
    return jsonError(request, 400, { code: "image_only", message: "Images only for now" });
  }
  if (file.size <= 0 || file.size > MAX_BYTES) {
    return jsonError(request, 400, {
      code: "file_too_large",
      message: `Image must be under ${Math.round(MAX_BYTES / (1024 * 1024))} MB`,
    });
  }

  const admin = createSupabaseServiceRoleClient();
  if (!admin) {
    return jsonError(request, 503, {
      code: "storage_unavailable",
      message: "Storage not configured",
    });
  }

  const ext =
    file.type === "image/png"
      ? "png"
      : file.type === "image/webp"
        ? "webp"
        : file.type === "image/gif"
          ? "gif"
          : "jpg";
  const path = `${user.id}/line-attach/${randomUUID()}.${ext}`;
  const bytes = Buffer.from(await file.arrayBuffer());
  const { error } = await admin.storage.from(BUCKET).upload(path, bytes, {
    contentType: file.type || "image/jpeg",
    upsert: false,
  });
  if (error) {
    return jsonError(request, 503, {
      code: "upload_failed",
      message: error.message || "Upload failed",
    });
  }

  const url = `/api/moments/media?path=${encodeURIComponent(path)}`;
  return jsonOk(request, { url, path }, { status: 201 });
}
