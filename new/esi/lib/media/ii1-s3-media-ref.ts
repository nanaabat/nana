/** Stored in DB as s3m:{userId}/{momentId}/{filename}. Old posts keep mm: on Supabase. */
export const II1_S3_MEDIA_PREFIX = "s3m:";
const MM_PREFIX = "mm:";

export function encodeIi1S3MediaRef(objectKey: string): string {
  return `${II1_S3_MEDIA_PREFIX}${objectKey.replace(/^\/+/, "")}`;
}

export function isIi1S3MediaRef(url: string | undefined | null): boolean {
  return typeof url === "string" && url.startsWith(II1_S3_MEDIA_PREFIX);
}

export function decodeIi1S3MediaRef(ref: string): string {
  return ref.startsWith(II1_S3_MEDIA_PREFIX) ? ref.slice(II1_S3_MEDIA_PREFIX.length) : ref;
}

function unwrapPrefix(raw: string): string {
  let value = raw;
  for (let i = 0; i < 4; i++) {
    if (value.startsWith(II1_S3_MEDIA_PREFIX)) {
      value = value.slice(II1_S3_MEDIA_PREFIX.length);
      continue;
    }
    if (value.startsWith(MM_PREFIX)) {
      value = value.slice(MM_PREFIX.length);
      continue;
    }
    break;
  }
  return value;
}

function stripQueryHash(value: string): string {
  return value.split("?")[0]?.split("#")[0] ?? value;
}

function keyFromUrl(raw: string): string | null {
  try {
    if (/^https?:\/\//i.test(raw)) {
      const url = new URL(raw);
      const fromQuery = url.searchParams.get("key") || url.searchParams.get("Key");
      if (fromQuery?.includes("/")) return decodeURIComponent(fromQuery.replace(/^\/+/, ""));
      return decodeURIComponent(url.pathname.replace(/^\/+/, ""));
    }
    if (/^s3:\/\//i.test(raw)) {
      const without = raw.replace(/^s3:\/\//i, "");
      const slash = without.indexOf("/");
      if (slash < 0) return null;
      return decodeURIComponent(stripQueryHash(without.slice(slash + 1)));
    }
  } catch {
    return null;
  }
  return null;
}

function sliceToOwner(raw: string, userId?: string): string {
  const owner = String(userId || "").trim();
  if (!owner) return raw;
  const marker = `${owner.toLowerCase()}/`;
  const idx = raw.toLowerCase().indexOf(marker);
  if (idx >= 0) return raw.slice(idx);
  return raw;
}

/**
 * Accept s3m: refs, mm: refs, raw object keys, URI-encoded values, and signed S3 URLs.
 * Share was failing when a client sent a URL (https:// includes "//") or skipped the s3m: prefix.
 */
export function normalizeIi1MediaObjectKey(ref: string, userId?: string): string {
  let raw = String(ref ?? "").trim().replace(/^['"]+|['"]+$/g, "");
  if (!raw || raw === "[object Object]" || /^blob:|^data:/i.test(raw)) return "";

  const fromUrlFirst = keyFromUrl(unwrapPrefix(raw));
  if (fromUrlFirst) {
    raw = fromUrlFirst;
  } else {
    try {
      if (!/^https?:\/\//i.test(raw) && !/^s3:\/\//i.test(raw)) {
        raw = decodeURIComponent(raw);
      }
    } catch {
      /* keep raw */
    }
    raw = unwrapPrefix(raw).replace(/^\/+/, "");
    const fromUrl = keyFromUrl(raw);
    if (fromUrl) raw = fromUrl;
  }

  raw = unwrapPrefix(stripQueryHash(raw)).replace(/^\/+/, "").replace(/\/{2,}/g, "/");
  return sliceToOwner(raw, userId);
}

export function asIi1S3MediaRef(ref: string, userId?: string): string {
  const key = normalizeIi1MediaObjectKey(ref, userId);
  if (!key) return "";
  return encodeIi1S3MediaRef(key);
}

export function isPlausibleIi1MediaObjectKey(key: string, userId?: string): boolean {
  if (!key || key.includes("..") || key.includes("://") || key.includes("?")) return false;
  const parts = key.split("/").filter(Boolean);
  if (parts.length < 2) return false;
  const owner = String(userId || "").trim();
  if (!owner) return parts.length >= 2;
  return key.toLowerCase().startsWith(`${owner.toLowerCase()}/`);
}

/** Clean s3m: ref the server will accept, or empty (caller should send the File instead). */
export function usableIi1S3MediaRef(ref: string, userId?: string): string {
  const encoded = asIi1S3MediaRef(ref, userId);
  const key = normalizeIi1MediaObjectKey(encoded, userId);
  if (!isPlausibleIi1MediaObjectKey(key, userId)) return "";
  return encodeIi1S3MediaRef(key);
}

/** True when ref is an object owned by this user. */
export function assertOwnedIi1S3MediaRef(userId: string, ref: string): string {
  const key = normalizeIi1MediaObjectKey(ref, userId);
  if (!userId || !isPlausibleIi1MediaObjectKey(key, userId)) {
    throw new Error("Invalid media reference");
  }
  return key;
}

export function ii1S3MediaKindFromKey(objectKey: string): "photo" | "video" {
  return /\.(mp4|mov|webm)$/i.test(objectKey) ? "video" : "photo";
}
