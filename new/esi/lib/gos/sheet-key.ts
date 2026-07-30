/**
 * CAD sheet path / key normalization for GOS (no path traversal).
 */

export function normalizeGosSheetKey(raw: string): string {
  const s = String(raw || "")
    .trim()
    .replace(/\\/g, "/")
    .replace(/^\.\/+/, "");
  if (!s) throw new Error("sheet_key is required");
  const parts = s.split("/").filter((p) => p.length > 0);
  if (!parts.length) throw new Error("sheet_key is required");
  for (const p of parts) {
    if (p === "." || p === "..") throw new Error("sheet_key must not contain '..' or '.' segments");
    if (/[\0\r\n]/.test(p)) throw new Error("sheet_key contains invalid characters");
  }
  const joined = parts.join("/");
  if (joined.length > 512) throw new Error("sheet_key is too long");
  return joined;
}

export function extensionFromFilename(filename: string): string {
  const name = String(filename || "").trim();
  const i = name.lastIndexOf(".");
  if (i <= 0 || i === name.length - 1) return "";
  return name.slice(i).toLowerCase();
}

export function assertSha256Hex(blobHash: string): string {
  const h = String(blobHash || "").trim().toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(h)) throw new Error("blob_hash must be a 64-char hex sha256");
  return h;
}
