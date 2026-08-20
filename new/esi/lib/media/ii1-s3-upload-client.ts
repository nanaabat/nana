"use client";

import { apiErrorMessage, readJsonResponse } from "@/lib/api/read-json-response";
import { validateIi1ProcessFile } from "@/lib/media/ii1-process-media";

export type Ii1UploadedMediaRef = {
  mode: "ref";
  mediaRef: string;
  mediaKind: "photo" | "video";
};

export type Ii1UploadedMediaFile = {
  mode: "file";
  file: File;
  mediaKind: "photo" | "video";
};

export type Ii1UploadedMedia = Ii1UploadedMediaRef | Ii1UploadedMediaFile;

type PresignOk = {
  signedUrl?: string;
  signed_url?: string;
  objectKey?: string;
  object_key?: string;
  mediaRef?: string;
  media_ref?: string;
  content_type?: string;
  data?: PresignOk;
};

function asS3MediaRef(raw: string): string {
  let value = raw.trim();
  if (!value) return "";
  try {
    value = decodeURIComponent(value);
  } catch {
    /* keep */
  }
  if (value.startsWith("s3m:") || value.startsWith("mm:")) return value;
  if (value.includes("/")) return `s3m:${value.replace(/^\/+/, "")}`;
  return value;
}

function mediaRefFromPresign(data: PresignOk & Record<string, unknown>): string {
  const nested = data.data && typeof data.data === "object" ? data.data : null;
  const raw =
    data.mediaRef ??
    data.media_ref ??
    nested?.mediaRef ??
    nested?.media_ref ??
    data.objectKey ??
    data.object_key ??
    nested?.objectKey ??
    nested?.object_key ??
    "";
  return asS3MediaRef(String(raw));
}

function signedUrlFromPresign(data: PresignOk & Record<string, unknown>): string {
  const nested = data.data && typeof data.data === "object" ? data.data : null;
  return String(data.signedUrl ?? data.signed_url ?? nested?.signedUrl ?? nested?.signed_url ?? "");
}

function mediaKindFromFile(file: File): "photo" | "video" {
  return file.type.startsWith("video/") ? "video" : "photo";
}

/**
 * Browser PUT to S3 via presign so II.I can use 30 MB image / 300 MB video caps.
 * Falls back to returning the File for the host FormData path when S3 is off.
 */
export async function uploadIi1ProcessMedia(file: File, momentId?: string): Promise<Ii1UploadedMedia> {
  const validation = validateIi1ProcessFile({
    contentType: file.type,
    byteSize: file.size,
    filename: file.name,
  });
  if (!validation.ok) throw new Error(validation.message);

  const presignRes = await fetch("/api/moments/media/presign", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      content_type: validation.mime,
      byte_size: file.size,
      original_filename: file.name,
      moment_id: momentId,
    }),
  });
  const presignData = (await readJsonResponse(presignRes)) as PresignOk & Record<string, unknown>;
  if (presignRes.status === 503) {
    return { mode: "file", file, mediaKind: validation.kind === "video" ? "video" : "photo" };
  }
  if (!presignRes.ok) {
    throw new Error(apiErrorMessage(presignData, "Could not prepare upload"));
  }

  const signedUrl = signedUrlFromPresign(presignData);
  const mediaRef = mediaRefFromPresign(presignData);
  const contentType = String(presignData.content_type ?? validation.mime);
  if (!signedUrl || !mediaRef) {
    throw new Error("Upload slot missing signed URL");
  }

  const put = await fetch(signedUrl, {
    method: "PUT",
    headers: { "Content-Type": contentType },
    body: file,
  });
  if (!put.ok) {
    throw new Error(`Upload failed for ${file.name} (${put.status})`);
  }

  return {
    mode: "ref",
    mediaRef,
    mediaKind: validation.kind === "video" ? "video" : "photo",
  };
}

export async function uploadIi1ProcessMediaMany(
  files: File[],
  momentId?: string,
): Promise<Ii1UploadedMedia[]> {
  const out: Ii1UploadedMedia[] = [];
  for (const file of files) {
    out.push(await uploadIi1ProcessMedia(file, momentId));
  }
  return out;
}

export { mediaKindFromFile };
