import { fileToDataUrl, MAX_MOMENT_MEDIA_BYTES } from "@/lib/media/form-file-data-url";
import { validateInstagramMediaFile } from "@/lib/media/instagram-limits";
import { ii1MediaS3Configured } from "@/lib/media/ii1-s3-media";
import { uploadMomentMedia } from "@/lib/media/moment-media-upload";

/** Prefer bucket/S3 storage; fall back to a data URL only when S3 is off and upload fails. */
export async function ingestMomentMediaFile(
  file: File,
  userId: string,
  momentId: string,
): Promise<{ mediaUrl: string; mediaKind: "photo" | "video" }> {
  const check = validateInstagramMediaFile({
    contentType: file.type || "application/octet-stream",
    byteSize: file.size,
  });
  if (!check.ok) {
    throw new Error(check.message);
  }

  const mediaKind: "photo" | "video" = check.kind === "video" ? "video" : "photo";

  if (ii1MediaS3Configured()) {
    const uploaded = await uploadMomentMedia({
      userId,
      momentId,
      file,
      contentType: check.mime,
      filename: file.name,
    });
    return { mediaUrl: uploaded.mediaRef, mediaKind };
  }

  if (file.size > MAX_MOMENT_MEDIA_BYTES) {
    throw new Error(
      `Media must be under ${Math.round(MAX_MOMENT_MEDIA_BYTES / (1024 * 1024))} MB on this host.`,
    );
  }

  try {
    const uploaded = await uploadMomentMedia({
      userId,
      momentId,
      file,
      contentType: file.type || "application/octet-stream",
      filename: file.name,
    });
    return { mediaUrl: uploaded.mediaRef, mediaKind };
  } catch (err) {
    console.warn("[moment-media-ingest] upload fallback", err instanceof Error ? err.message : err);
    const parsed = await fileToDataUrl(file);
    return { mediaUrl: parsed.dataUrl, mediaKind: parsed.mediaKind };
  }
}
