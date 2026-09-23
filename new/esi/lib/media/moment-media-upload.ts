import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { encodeMomentMediaRef } from "@/lib/media/moment-media-ref";
import { objectStore } from "@/lib/storage/object-store";
import {
  encodeIi1S3MediaRef,
  ii1MediaS3Configured,
  ii1S3MediaObjectKey,
  putIi1S3MediaObject,
} from "@/lib/media/ii1-s3-media";

const BUCKET = "moment-media";

export type MomentMediaUploadInput = {
  userId: string;
  momentId: string;
  file: Blob;
  contentType: string;
  filename?: string;
};

export type MomentMediaUploadResult = {
  /** mm: or s3m: storage ref for DB */
  mediaRef: string;
  storagePath: string;
};

/** Upload binary to S3 when configured, else Supabase moment-media/{userId}/{momentId}/... */
export async function uploadMomentMedia(input: MomentMediaUploadInput): Promise<MomentMediaUploadResult> {
  const storagePath = ii1S3MediaObjectKey({
    userId: input.userId,
    momentId: input.momentId,
    contentType: input.contentType,
    filename: input.filename,
  });
  const bytes = Buffer.from(await input.file.arrayBuffer());

  if (ii1MediaS3Configured()) {
    await putIi1S3MediaObject({
      objectKey: storagePath,
      body: bytes,
      contentType: input.contentType,
    });
    return {
      mediaRef: encodeIi1S3MediaRef(storagePath),
      storagePath,
    };
  }

  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required for moment-media upload");

  const { error } = await objectStore(BUCKET).upload(storagePath, bytes, {
    contentType: input.contentType,
    upsert: true,
  });
  if (error) throw new Error(error.message);

  return {
    mediaRef: encodeMomentMediaRef(storagePath),
    storagePath,
  };
}
