import { createHash } from "node:crypto";

function sha256Hex(input: string | Uint8Array): string {
  const h = createHash("sha256");
  h.update(input);
  return h.digest("hex");
}

function normalizeTextBytes(bytes: Uint8Array): string {
  // Best-effort UTF-8 decode; replacement chars are acceptable for normalization.
  return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
}

function canonicalizePdf(bytes: Uint8Array): string | null {
  const text = normalizeTextBytes(bytes);
  if (!text.includes("%PDF")) return null;
  const out = text
    .replace(/\/CreationDate\s*\([^\)]*\)/g, "/CreationDate()")
    .replace(/\/ModDate\s*\([^\)]*\)/g, "/ModDate()")
    .replace(/\/Producer\s*\([^\)]*\)/g, "/Producer()")
    .replace(/\/Creator\s*\([^\)]*\)/g, "/Creator()")
    .replace(/\/ID\s*\[[^\]]*\]/g, "/ID[]");
  return sha256Hex(out);
}

function canonicalizeObj(bytes: Uint8Array): string | null {
  const text = normalizeTextBytes(bytes);
  if (!/[ \t]v[tn]?\s|^f\s/m.test(text)) return null;
  const lines = text
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"));
  return sha256Hex(lines.join("\n"));
}

function canonicalizeFbx(bytes: Uint8Array): string | null {
  const text = normalizeTextBytes(bytes);
  if (!/FBX|Kaydara/i.test(text)) return null;
  const out = text
    .replace(/CreationTimeStamp\s*\{[^}]*\}/gi, "CreationTimeStamp{}")
    .replace(/Creator:\s*"[^"]*"/gi, 'Creator:""')
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n");
  return sha256Hex(out);
}

export function computeCanonicalHash(input: {
  filename: string;
  mimeType?: string | null;
  bytes: Uint8Array;
}): string | null {
  const name = String(input.filename || "").toLowerCase();
  const mime = String(input.mimeType || "").toLowerCase();

  if (name.endsWith(".pdf") || mime === "application/pdf") {
    return canonicalizePdf(input.bytes);
  }
  if (name.endsWith(".obj") || mime === "text/plain") {
    return canonicalizeObj(input.bytes);
  }
  if (name.endsWith(".fbx") || /fbx/.test(mime)) {
    return canonicalizeFbx(input.bytes);
  }
  return null;
}

