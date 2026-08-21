import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export {
  II1_S3_MEDIA_PREFIX,
  asIi1S3MediaRef,
  assertOwnedIi1S3MediaRef,
  decodeIi1S3MediaRef,
  encodeIi1S3MediaRef,
  isIi1S3MediaRef,
  isPlausibleIi1MediaObjectKey,
  normalizeIi1MediaObjectKey,
  usableIi1S3MediaRef,
  ii1S3MediaKindFromKey,
} from "@/lib/media/ii1-s3-media-ref";

const SIGNED_GET_SECONDS = 60 * 15;
/** Longer window for AltStore / Sideloadly to pull phone binaries. */
const SIGNED_PHONE_GET_SECONDS = 60 * 60;
const SIGNED_PUT_SECONDS = 60 * 15;

export function ii1MediaS3Bucket(): string {
  return (process.env.ESI_II1_MEDIA_S3_BUCKET ?? "").trim();
}

export function ii1MediaS3Region(): string {
  return (process.env.ESI_II1_MEDIA_S3_REGION ?? process.env.AWS_REGION ?? "us-east-2").trim();
}

function accessKeyId(): string {
  return (process.env.ESI_II1_MEDIA_AWS_ACCESS_KEY_ID ?? process.env.AWS_ACCESS_KEY_ID ?? "").trim();
}

function secretAccessKey(): string {
  return (process.env.ESI_II1_MEDIA_AWS_SECRET_ACCESS_KEY ?? process.env.AWS_SECRET_ACCESS_KEY ?? "").trim();
}

/** True when II.I media can land in AWS instead of Supabase moment-media. */
export function ii1MediaS3Configured(): boolean {
  return Boolean(ii1MediaS3Bucket() && accessKeyId() && secretAccessKey());
}

export function ii1S3MediaObjectKey(input: {
  userId: string;
  momentId: string;
  contentType: string;
  filename?: string;
}): string {
  const ext = extFromContentType(input.contentType);
  const raw = input.filename?.replace(/[^\w.-]+/g, "_").slice(0, 48) || "";
  const stem = raw.replace(/\.(jpe?g|png|webp|gif|heic|heif|mp4|mov|webm)$/i, "");
  const base = stem || crypto.randomUUID();
  return `${input.userId}/${input.momentId}/${base}.${ext}`;
}

function extFromContentType(contentType: string): string {
  if (contentType.includes("video")) return "mp4";
  if (contentType.includes("png")) return "png";
  if (contentType.includes("webp")) return "webp";
  if (contentType.includes("gif")) return "gif";
  if (contentType.includes("heic") || contentType.includes("heif")) return "heic";
  return "jpg";
}

function s3Client(): S3Client {
  return new S3Client({
    region: ii1MediaS3Region(),
    credentials: {
      accessKeyId: accessKeyId(),
      secretAccessKey: secretAccessKey(),
    },
  });
}

export async function putIi1S3MediaObject(input: {
  objectKey: string;
  body: Buffer;
  contentType: string;
}): Promise<void> {
  const bucket = ii1MediaS3Bucket();
  if (!bucket) throw new Error("ESI_II1_MEDIA_S3_BUCKET is not set");
  await s3Client().send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: input.objectKey,
      Body: input.body,
      ContentType: input.contentType,
    }),
  );
}

export async function signedIi1S3MediaGetUrl(
  objectKey: string,
  expiresInSeconds: number = SIGNED_GET_SECONDS,
): Promise<string> {
  const bucket = ii1MediaS3Bucket();
  if (!bucket) throw new Error("ESI_II1_MEDIA_S3_BUCKET is not set");
  const expiresIn = Math.min(Math.max(60, expiresInSeconds), 60 * 60 * 12);
  return getSignedUrl(
    s3Client(),
    new GetObjectCommand({ Bucket: bucket, Key: objectKey }),
    { expiresIn },
  );
}

export function ii1PhoneSignedGetSeconds(): number {
  return SIGNED_PHONE_GET_SECONDS;
}

export async function signedIi1S3MediaPutUrl(input: {
  objectKey: string;
  contentType: string;
}): Promise<string> {
  const bucket = ii1MediaS3Bucket();
  if (!bucket) throw new Error("ESI_II1_MEDIA_S3_BUCKET is not set");
  return getSignedUrl(
    s3Client(),
    new PutObjectCommand({
      Bucket: bucket,
      Key: input.objectKey,
      ContentType: input.contentType,
    }),
    { expiresIn: SIGNED_PUT_SECONDS },
  );
}
