import { ingestMomentMediaFile } from "@/lib/media/moment-media-ingest";
import {
  asIi1S3MediaRef,
  ii1S3MediaKindFromKey,
  usableIi1S3MediaRef,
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
    const kindRaw = opts.kindKey ? opts.form.get(opts.kindKey) : null;
    if (isMomentMediaRef(ref) && !ref.startsWith("s3m:")) {
      return { mediaUrl: ref, mediaKind: kindFromForm(kindRaw, ref) };
    }
    const owned = usableIi1S3MediaRef(ref, opts.userId);
    if (owned) {
      return {
        mediaUrl: asIi1S3MediaRef(owned, opts.userId),
        mediaKind: kindFromForm(kindRaw, owned),
      };
    }
  }

  const file = opts.form.get(opts.fileKey);
  if (file instanceof File && file.size > 0) {
    return ingestMomentMediaFile(file, opts.userId, opts.momentId);
  }
  return null;
}
