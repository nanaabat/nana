import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { ii1MediaS3Configured } from "@/lib/media/ii1-s3-media";
import { uploadMomentMedia } from "@/lib/media/moment-media-upload";

export const maxDuration = 60;

const MAX_BYTES = 6 * 1024 * 1024;

/**
 * POST multipart `file` image → store under line-attach/ and return a media URL for Line bodies.
 * Prefers II.I S3 (same path as moments) so Capacitor / web hosts do not hit a broken Supabase DNS.
 */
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

  try {
    const uploaded = await uploadMomentMedia({
      userId: user.id,
      momentId: "line-attach",
      file,
      contentType: file.type || "image/jpeg",
      filename: file.name || undefined,
    });
    const pathParam = uploaded.mediaRef;
    const url = `/api/moments/media?path=${encodeURIComponent(pathParam)}`;
    return jsonOk(
      request,
      {
        url,
        path: uploaded.storagePath,
        storage: ii1MediaS3Configured() ? "s3" : "supabase",
      },
      { status: 201 },
    );
  } catch (e) {
    const raw = e instanceof Error ? e.message : "Upload failed";
    const dns =
      /name resolution failed|ENOTFOUND|getaddrinfo|EAI_AGAIN|dns/i.test(raw);
    return jsonError(request, 503, {
      code: dns ? "storage_dns" : "upload_failed",
      message: dns
        ? "Media storage host is unreachable. Try again, or ask ops to confirm II.I media S3."
        : raw || "Upload failed",
    });
  }
}
