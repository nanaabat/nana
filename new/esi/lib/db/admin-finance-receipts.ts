import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import {
  receiptViewUrl,
  sanitizeReceiptPath,
} from "@/lib/finance/receipt-url";
import { randomUUID } from "crypto";
import { objectStore } from "@/lib/storage/object-store";

export const ADMIN_FINANCE_BUCKET = "admin-finance";
export const RECEIPT_MAX_BYTES = 2 * 1024 * 1024;
export const RECEIPT_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

const EXT_BY_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

export { isReceiptImageUrl, parseReceiptStoragePath, receiptViewUrl, sanitizeReceiptPath } from "@/lib/finance/receipt-url";

function requireAdminClient() {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");
  return admin;
}

export async function uploadFinanceReceipt(input: {
  bytes: ArrayBuffer;
  contentType: string;
  originalFilename?: string;
  expenseId?: string | null;
}): Promise<{ storage_path: string; view_url: string }> {
  const mime = input.contentType.split(";")[0]?.trim().toLowerCase() ?? "";
  if (!RECEIPT_MIME_TYPES.has(mime)) {
    throw new Error("Receipt must be a JPEG, PNG, WebP, or GIF image");
  }
  if (input.bytes.byteLength <= 0) throw new Error("Empty file");
  if (input.bytes.byteLength > RECEIPT_MAX_BYTES) {
    throw new Error("Receipt image must be 2 MB or smaller");
  }

  const ext = EXT_BY_MIME[mime] ?? "jpg";
  const folder =
    (input.expenseId || "pending").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64) || "pending";
  const storagePath = `receipts/${folder}/${randomUUID()}.${ext}`;

  const admin = requireAdminClient();
  const { error } = await objectStore(ADMIN_FINANCE_BUCKET).upload(storagePath, input.bytes, {
    contentType: mime,
    upsert: false,
  });
  if (error) throw new Error(error.message);

  return {
    storage_path: storagePath,
    view_url: receiptViewUrl(storagePath),
  };
}

export async function createFinanceReceiptSignedUrl(
  storagePath: string
): Promise<string | null> {
  const path = sanitizeReceiptPath(storagePath);
  if (!path) return null;
  const admin = requireAdminClient();
  const { data, error } = await objectStore(ADMIN_FINANCE_BUCKET)
    .createSignedUrl(path, 60 * 15);
  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}
