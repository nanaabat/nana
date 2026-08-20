import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { encodeMomentMediaRef } from "@/lib/media/moment-media-ref";

const BUCKET = "moment-media";

export type MomentMediaUploadInput = {
  userId: string;
  momentId: string;
  file: Blob;
  contentType: string;
  filename?: string;
};

export type MomentMediaUploadResult = {
  /** mm: storage ref for DB */
  mediaRef: string;
  storagePath: string;
};

function extFromContentType(contentType: string): string {
  if (contentType.includes("video")) return "mp4";
  if (contentType.includes("png")) return "png";
  if (contentType.includes("webp")) return "webp";
  return "jpg";
}

/** Upload binary to moment-media/{userId}/{momentId}/... */
export async function uploadMomentMedia(input: MomentMediaUploadInput): Promise<MomentMediaUploadResult> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required for moment-media upload");

  const ext = extFromContentType(input.contentType);
  const base = input.filename?.replace(/[^\w.-]+/g, "_").slice(0, 48) || crypto.randomUUID();
  const storagePath = `${input.userId}/${input.momentId}/${base}.${ext}`;

  const bytes = Buffer.from(await input.file.arrayBuffer());
  const { error } = await admin.storage.from(BUCKET).upload(storagePath, bytes, {
    contentType: input.contentType,
    upsert: true,
  });
  if (error) throw new Error(error.message);

  return {
    mediaRef: encodeMomentMediaRef(storagePath),
    storagePath,
  };
}
