/**
 * Trace overlay PNGs on Moments / Seals (Verse tracing paper).
 * Primary store: AWS S3 (same II.I media bucket). Not geometry Land.
 */

import {
  ii1MediaS3Configured,
  putIi1S3MediaObject,
  signedIi1S3MediaPutUrl,
} from "@/lib/media/ii1-s3-media";
import { encodeIi1S3MediaRef } from "@/lib/media/ii1-s3-media-ref";

const TRACE_DIRECT_MAX = 900_000;

export function vaultTraceOverlayObjectKey(input: {
  projectId: string;
  userId: string;
  ext?: string;
}): string {
  const ext = String(input.ext || "png").replace(/[^a-z0-9]+/gi, "").toLowerCase() || "png";
  const id = crypto.randomUUID().slice(0, 12);
  return `${input.userId}/vault-trace/${input.projectId}/${id}.${ext}`;
}

export function vaultTraceOverlayPreviewUrl(objectKey: string): string {
  const ref = encodeIi1S3MediaRef(objectKey);
  return `/api/moments/media?path=${encodeURIComponent(ref)}`;
}

/** Server-side PUT for small PNG overlays. */
export async function uploadVaultTraceOverlay(input: {
  projectId: string;
  userId: string;
  bytes: Uint8Array;
  contentType?: string;
}): Promise<{ objectKey: string; previewUrl: string; mediaRef: string }> {
  if (!ii1MediaS3Configured()) {
    throw new Error("Trace storage is not configured");
  }
  if (input.bytes.byteLength < 32) throw new Error("Empty overlay");
  if (input.bytes.byteLength > TRACE_DIRECT_MAX) {
    throw new Error("Overlay too large; use signed upload");
  }
  const mime = String(input.contentType || "image/png").toLowerCase();
  if (!mime.startsWith("image/")) throw new Error("Overlay must be an image");
  const ext = mime.includes("webp") ? "webp" : mime.includes("jpeg") || mime.includes("jpg") ? "jpg" : "png";
  const objectKey = vaultTraceOverlayObjectKey({
    projectId: input.projectId,
    userId: input.userId,
    ext,
  });
  await putIi1S3MediaObject({
    objectKey,
    body: Buffer.from(input.bytes),
    contentType: mime,
  });
  const mediaRef = encodeIi1S3MediaRef(objectKey);
  return {
    objectKey,
    mediaRef,
    previewUrl: vaultTraceOverlayPreviewUrl(objectKey),
  };
}

export async function presignVaultTraceOverlay(input: {
  projectId: string;
  userId: string;
  contentType: string;
}): Promise<{ signedUrl: string; objectKey: string; mediaRef: string; previewUrl: string }> {
  if (!ii1MediaS3Configured()) {
    throw new Error("Trace storage is not configured");
  }
  const mime = String(input.contentType || "image/png").toLowerCase();
  if (!mime.startsWith("image/")) throw new Error("Overlay must be an image");
  const ext = mime.includes("webp") ? "webp" : "png";
  const objectKey = vaultTraceOverlayObjectKey({
    projectId: input.projectId,
    userId: input.userId,
    ext,
  });
  const signedUrl = await signedIi1S3MediaPutUrl({
    objectKey,
    contentType: mime,
  });
  return {
    signedUrl,
    objectKey,
    mediaRef: encodeIi1S3MediaRef(objectKey),
    previewUrl: vaultTraceOverlayPreviewUrl(objectKey),
  };
}
