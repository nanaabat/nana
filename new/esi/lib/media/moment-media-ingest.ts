import { fileToDataUrl } from "@/lib/media/form-file-data-url";
import { uploadMomentMedia } from "@/lib/media/moment-media-upload";

/** Prefer bucket storage; fall back to compressed data URL if upload fails. */
export async function ingestMomentMediaFile(
  file: File,
  userId: string,
  momentId: string,
): Promise<{ mediaUrl: string; mediaKind: "photo" | "video" }> {
  try {
    const uploaded = await uploadMomentMedia({
      userId,
      momentId,
      file,
      contentType: file.type || "application/octet-stream",
      filename: file.name,
    });
    const mediaKind = file.type.startsWith("video/") ? "video" : "photo";
    return { mediaUrl: uploaded.mediaRef, mediaKind };
  } catch (err) {
    console.warn("[moment-media-ingest] upload fallback", err instanceof Error ? err.message : err);
    const parsed = await fileToDataUrl(file);
    return { mediaUrl: parsed.dataUrl, mediaKind: parsed.mediaKind };
  }
}
