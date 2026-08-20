import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

/** Stored in DB as s3m:{userId}/{momentId}/{filename}. Old posts keep mm: on Supabase. */
export const II1_S3_MEDIA_PREFIX = "s3m:";

const SIGNED_GET_SECONDS = 60 * 15;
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

export function encodeIi1S3MediaRef(objectKey: string): string {
  return `${II1_S3_MEDIA_PREFIX}${objectKey}`;
}

export function isIi1S3MediaRef(url: string | undefined | null): boolean {
  return typeof url === "string" && url.startsWith(II1_S3_MEDIA_PREFIX);
}

export function decodeIi1S3MediaRef(ref: string): string {
  return ref.startsWith(II1_S3_MEDIA_PREFIX) ? ref.slice(II1_S3_MEDIA_PREFIX.length) : ref;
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

export async function signedIi1S3MediaGetUrl(objectKey: string): Promise<string> {
  const bucket = ii1MediaS3Bucket();
  if (!bucket) throw new Error("ESI_II1_MEDIA_S3_BUCKET is not set");
  return getSignedUrl(
    s3Client(),
    new GetObjectCommand({ Bucket: bucket, Key: objectKey }),
    { expiresIn: SIGNED_GET_SECONDS },
  );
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

/** True when ref is an s3m: object owned by this user. */
export function assertOwnedIi1S3MediaRef(userId: string, ref: string): string {
  const key = normalizeIi1MediaObjectKey(ref);
  if (
    !userId ||
    !key ||
    key.includes("..") ||
    key.includes("//") ||
    !key.startsWith(`${userId}/`)
  ) {
    throw new Error("Invalid media reference");
  }
  const parts = key.split("/").filter(Boolean);
  if (parts.length < 3) {
    throw new Error("Invalid media reference");
  }
  return key;
}

/**
 * Accept s3m: refs, mm: refs, raw object keys, and URI-encoded values.
 * Share was failing when a client sent the object key without the s3m: prefix.
 */
export function normalizeIi1MediaObjectKey(ref: string): string {
  let raw = ref.trim();
  if (!raw) return "";
  try {
    raw = decodeURIComponent(raw);
  } catch {
    /* keep raw */
  }
  if (raw.startsWith(II1_S3_MEDIA_PREFIX)) {
    raw = decodeIi1S3MediaRef(raw);
  } else if (raw.startsWith("mm:")) {
    raw = raw.slice(3);
  }
  return raw.replace(/^\/+/, "");
}

export function asIi1S3MediaRef(ref: string): string {
  const key = normalizeIi1MediaObjectKey(ref);
  if (!key) return "";
  return encodeIi1S3MediaRef(key);
}

export function ii1S3MediaKindFromKey(objectKey: string): "photo" | "video" {
  return /\.(mp4|mov|webm)$/i.test(objectKey) ? "video" : "photo";
}
