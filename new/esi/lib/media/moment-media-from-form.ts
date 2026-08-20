import { ingestMomentMediaFile } from "@/lib/media/moment-media-ingest";
import {
  asIi1S3MediaRef,
  assertOwnedIi1S3MediaRef,
  ii1S3MediaKindFromKey,
  isIi1S3MediaRef,
  normalizeIi1MediaObjectKey,
} from "@/lib/media/ii1-s3-media-ref";
import { isMomentMediaRef } from "@/lib/media/moment-media-ref";

export type MomentMediaIngested = {
  mediaUrl: string;
  mediaKind: "photo" | "video";
};

function kindFromForm(raw: FormDataEntryValue | null, objectKey: string): "photo" | "video" {
  if (raw === "video" || raw === "image") return raw === "video" ? "video" : "photo";
  if (raw === "photo") return "photo";
  return ii1S3MediaKindFromKey(objectKey);
}

function looksLikeOwnedObjectKey(userId: string, ref: string): boolean {
  const key = normalizeIi1MediaObjectKey(ref, userId);
  return Boolean(
    userId &&
      key.toLowerCase().startsWith(`${userId.toLowerCase()}/`) &&
      key.split("/").filter(Boolean).length >= 3,
  );
}

/** Read either an S3 media ref or an uploaded File for one process/cover slot. */
export async function readMomentMediaInput(opts: {
  form: FormData;
  fileKey: string;
  refKey: string;
  kindKey?: string;
  userId: string;
  momentId: string;
}): Promise<MomentMediaIngested | null> {
  const refRaw = opts.form.get(opts.refKey);
  if (typeof refRaw === "string" && refRaw.trim()) {
    const ref = refRaw.trim();
    const isKnownPrefix = isIi1S3MediaRef(ref) || isMomentMediaRef(ref);
    if (!isKnownPrefix && !looksLikeOwnedObjectKey(opts.userId, ref)) {
      throw Object.assign(new Error("Invalid media reference"), { code: "invalid_media_ref" as const });
    }
    const key = assertOwnedIi1S3MediaRef(opts.userId, ref);
    const kindRaw = opts.kindKey ? opts.form.get(opts.kindKey) : null;
    const mediaUrl =
      isMomentMediaRef(ref) && !ref.trim().startsWith("s3m:")
        ? ref
        : asIi1S3MediaRef(ref, opts.userId);
    return { mediaUrl, mediaKind: kindFromForm(kindRaw, key) };
  }

  const file = opts.form.get(opts.fileKey);
  if (file instanceof File && file.size > 0) {
    return ingestMomentMediaFile(file, opts.userId, opts.momentId);
  }
  return null;
}
