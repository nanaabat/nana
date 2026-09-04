import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import {
  II1_LINE_ATTACH_MAX_IMAGE_BYTES,
  II1_LINE_ATTACH_MAX_VIDEO_BYTES,
  inferLineAttachKind,
} from "@/lib/ii1/line-attach-media";
import { ii1MediaS3Configured } from "@/lib/media/ii1-s3-media";
import { uploadMomentMedia } from "@/lib/media/moment-media-upload";

export const maxDuration = 60;

/**
 * POST multipart `file` image or short video → store under line-attach/ and return a media URL.
 * Prefers II.I S3 (same path as moments) so Capacitor / web hosts do not hit a broken Supabase DNS.
 *
 * Limits (see lib/ii1/line-attach-media.ts): images 6 MB, videos 25 MB;
 * composer caps total items at 5 (1 video max).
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

  const kind = inferLineAttachKind(file.name || "", file.type);
  const isImage = file.type.startsWith("image/") || kind === "image";
  const isVideo = file.type.startsWith("video/") || kind === "video";
  if (!isImage && !isVideo) {
    return jsonError(request, 400, {
      code: "unsupported_media",
      message: "Images or short videos only",
    });
  }

  const maxBytes = isVideo ? II1_LINE_ATTACH_MAX_VIDEO_BYTES : II1_LINE_ATTACH_MAX_IMAGE_BYTES;
  if (file.size <= 0 || file.size > maxBytes) {
    return jsonError(request, 400, {
      code: "file_too_large",
      message: `${isVideo ? "Video" : "Image"} must be under ${Math.round(maxBytes / (1024 * 1024))} MB`,
    });
  }

  try {
    const uploaded = await uploadMomentMedia({
      userId: user.id,
      momentId: "line-attach",
      file,
      contentType: file.type || (isVideo ? "video/mp4" : "image/jpeg"),
      filename: file.name || undefined,
    });
    const pathParam = uploaded.mediaRef;
    const url = `/api/moments/media?path=${encodeURIComponent(pathParam)}`;
    return jsonOk(
      request,
      {
        url,
        kind: isVideo ? "video" : "image",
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
