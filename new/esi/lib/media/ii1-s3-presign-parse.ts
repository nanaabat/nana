import {
  asIi1S3MediaRef,
  isPlausibleIi1MediaObjectKey,
  normalizeIi1MediaObjectKey,
} from "@/lib/media/ii1-s3-media-ref";

function coerceJson(data: unknown): unknown {
  if (typeof data !== "string") return data;
  const trimmed = data.trim();
  if (!trimmed.startsWith("{") && !trimmed.startsWith("[")) return data;
  try {
    return JSON.parse(trimmed) as unknown;
  } catch {
    return data;
  }
}

function firstString(...values: unknown[]): string {
  for (const value of values) {
    if (typeof value !== "string") continue;
    const trimmed = value.trim();
    if (trimmed && trimmed !== "[object Object]") return trimmed;
  }
  return "";
}

function firstHttp(...values: unknown[]): string {
  for (const value of values) {
    if (typeof value !== "string") continue;
    const trimmed = value.trim();
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
  }
  return "";
}

function collectStrings(value: unknown, out: Record<string, string>, depth = 0): void {
  if (depth > 6 || value == null) return;
  if (typeof value !== "object") return;
  if (Array.isArray(value)) {
    for (const item of value) collectStrings(item, out, depth + 1);
    return;
  }
  for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
    if (typeof nested === "string") {
      const trimmed = nested.trim();
      if (trimmed && out[key] == null) out[key] = trimmed;
      continue;
    }
    collectStrings(nested, out, depth + 1);
  }
}

function bagLookup(bag: Record<string, string>, names: string[]): string[] {
  const lower = new Map(Object.entries(bag).map(([key, value]) => [key.toLowerCase(), value]));
  return names.map((name) => lower.get(name.toLowerCase()) ?? "");
}

function scanPresignUrl(bag: Record<string, string>): string {
  for (const value of Object.values(bag)) {
    if (!/^https?:\/\//i.test(value)) continue;
    if (/(?:X-Amz-|amazonaws\.com|cloudfront\.net)/i.test(value)) return value;
  }
  return "";
}

export function parseIi1PresignResponse(data: unknown): { signedUrl: string; mediaRef: string } {
  const root = coerceJson(data);
  const bag: Record<string, string> = {};
  collectStrings(root, bag);

  const namedUrl = firstHttp(
    ...bagLookup(bag, ["signedUrl", "signed_url", "uploadUrl", "upload_url", "presignedUrl", "url"]),
  );
  const signedUrl = namedUrl || scanPresignUrl(bag);

  const rawKey = firstString(
    ...bagLookup(bag, ["mediaRef", "media_ref", "objectKey", "object_key", "key"]),
  );
  let mediaRef = asIi1S3MediaRef(rawKey);
  if (!isPlausibleIi1MediaObjectKey(normalizeIi1MediaObjectKey(mediaRef)) && signedUrl) {
    mediaRef = asIi1S3MediaRef(signedUrl);
  }
  return { signedUrl, mediaRef };
}
