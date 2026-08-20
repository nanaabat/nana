"use client";

import { apiErrorMessage, readJsonResponse } from "@/lib/api/read-json-response";
import { validateIi1ProcessFile } from "@/lib/media/ii1-process-media";
import { parseIi1PresignResponse } from "@/lib/media/ii1-s3-presign-parse";
import { usableIi1S3MediaRef } from "@/lib/media/ii1-s3-media-ref";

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

const MAX_PARALLEL_UPLOADS = 4;

let activeUploads = 0;
const uploadWaiters: Array<() => void> = [];

async function withUploadSlot<T>(fn: () => Promise<T>): Promise<T> {
  while (activeUploads >= MAX_PARALLEL_UPLOADS) {
    await new Promise<void>((resolve) => uploadWaiters.push(resolve));
  }
  activeUploads += 1;
  try {
    return await fn();
  } finally {
    activeUploads -= 1;
    const next = uploadWaiters.shift();
    if (next) next();
  }
}

function mediaKindFromFile(file: File): "photo" | "video" {
  return file.type.startsWith("video/") ? "video" : "photo";
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function requestPresign(file: File, mime: string, momentId?: string): Promise<Response> {
  let last: Response | null = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const res = await fetch("/api/moments/media/presign", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content_type: mime,
        byte_size: file.size,
        original_filename: file.name,
        moment_id: momentId,
      }),
    });
    last = res;
    if (res.status === 429 && attempt < 2) {
      await sleep(400 * (attempt + 1));
      continue;
    }
    return res;
  }
  return last as Response;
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

  return withUploadSlot(async () => {
    const presignRes = await requestPresign(file, validation.mime, momentId);
    const presignData = await readJsonResponse(presignRes);
    if (presignRes.status === 503) {
      return { mode: "file", file, mediaKind: validation.kind === "video" ? "video" : "photo" };
    }
    if (!presignRes.ok) {
      throw new Error(apiErrorMessage(presignData, "Could not prepare upload"));
    }

    let parsed = parseIi1PresignResponse(presignData);
    if (!parsed.signedUrl) {
      const retryRes = await requestPresign(file, validation.mime, momentId);
      const retryData = await readJsonResponse(retryRes);
      if (retryRes.status === 503) {
        return { mode: "file", file, mediaKind: validation.kind === "video" ? "video" : "photo" };
      }
      if (!retryRes.ok) {
        throw new Error(apiErrorMessage(retryData, "Could not prepare upload"));
      }
      parsed = parseIi1PresignResponse(retryData);
    }

    const contentType =
      typeof presignData.content_type === "string" && presignData.content_type.trim()
        ? presignData.content_type
        : validation.mime;
    if (!parsed.signedUrl) {
      return { mode: "file", file, mediaKind: validation.kind === "video" ? "video" : "photo" };
    }

    const put = await fetch(parsed.signedUrl, {
      method: "PUT",
      headers: { "Content-Type": contentType },
      body: file,
    });
    if (!put.ok) {
      throw new Error(`Upload failed for ${file.name} (${put.status})`);
    }

    const mediaRef = usableIi1S3MediaRef(parsed.mediaRef) || usableIi1S3MediaRef(parsed.signedUrl);
    if (!mediaRef) {
      return { mode: "file", file, mediaKind: validation.kind === "video" ? "video" : "photo" };
    }

    return {
      mode: "ref",
      mediaRef,
      mediaKind: validation.kind === "video" ? "video" : "photo",
    };
  });
}

export type Ii1UploadSession = {
  batchId: string;
  queue(key: string, file: File): Promise<Ii1UploadedMedia>;
  drop(key: string): void;
  pendingCount(): number;
  awaitCell(key: string, file: File): Promise<Ii1UploadedMedia>;
};

export function createIi1UploadSession(): Ii1UploadSession {
  const batchId = crypto.randomUUID();
  const jobs = new Map<string, { file: File; promise: Promise<Ii1UploadedMedia> }>();
  const pending = new Set<string>();

  function queue(key: string, file: File): Promise<Ii1UploadedMedia> {
    const existing = jobs.get(key);
    if (existing?.file === file) return existing.promise;
    pending.add(key);
    const promise = uploadIi1ProcessMedia(file, batchId).finally(() => {
      pending.delete(key);
    });
    jobs.set(key, { file, promise });
    return promise;
  }

  return {
    batchId,
    queue,
    drop(key: string) {
      pending.delete(key);
      jobs.delete(key);
    },
    pendingCount() {
      return pending.size;
    },
    awaitCell(key: string, file: File) {
      return queue(key, file);
    },
  };
}

export async function uploadIi1ProcessMediaMany(
  files: File[],
  momentId?: string,
): Promise<Ii1UploadedMedia[]> {
  return Promise.all(files.map((file) => uploadIi1ProcessMedia(file, momentId)));
}

export { mediaKindFromFile };
