/** Client-safe receipt URL helpers (no Node / Supabase imports). */

export function isReceiptImageUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  const v = url.trim().toLowerCase();
  if (!v) return false;
  if (v.startsWith("data:image/")) return true;
  if (v.includes("/api/finance/receipts/view")) return true;
  return /\.(jpg|jpeg|png|webp|gif)(\?|#|$)/i.test(v);
}

export function receiptViewUrl(storagePath: string): string {
  return `/api/finance/receipts/view?path=${encodeURIComponent(storagePath)}`;
}

export function sanitizeReceiptPath(path: string): string | null {
  const cleaned = path.trim().replace(/^\/+/, "");
  if (!cleaned.startsWith("receipts/")) return null;
  if (cleaned.includes("..") || cleaned.includes("\\")) return null;
  if (!/^receipts\/[a-zA-Z0-9/_.=+-]+\.(jpg|jpeg|png|webp|gif)$/i.test(cleaned)) {
    return null;
  }
  return cleaned;
}

export function parseReceiptStoragePath(viewUrlOrPath: string): string | null {
  const raw = viewUrlOrPath.trim();
  if (!raw) return null;
  if (raw.startsWith("receipts/")) return sanitizeReceiptPath(raw);
  try {
    const u = new URL(raw, "https://esi.local");
    if (u.pathname === "/api/finance/receipts/view") {
      return sanitizeReceiptPath(u.searchParams.get("path") ?? "");
    }
  } catch {
    // not a URL
  }
  return null;
}
