import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getAdminUserOrNull } from "@/lib/auth/require-admin";
import {
  RECEIPT_MAX_BYTES,
  uploadFinanceReceipt,
} from "@/lib/db/admin-finance-receipts";

export async function POST(request: Request) {
  const admin = await getAdminUserOrNull();
  if (!admin) {
    return jsonError(request, 403, { code: "forbidden", message: "Admin access required" });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return jsonError(request, 400, { code: "invalid_form", message: "Expected multipart form data" });
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return jsonError(request, 400, { code: "validation_error", message: "file is required" });
  }
  if (file.size > RECEIPT_MAX_BYTES) {
    return jsonError(request, 400, {
      code: "file_too_large",
      message: "Receipt image must be 2 MB or smaller",
    });
  }

  const expenseIdRaw = form.get("expense_id");
  const expenseId =
    typeof expenseIdRaw === "string" && expenseIdRaw.trim() ? expenseIdRaw.trim() : null;

  try {
    const bytes = await file.arrayBuffer();
    const uploaded = await uploadFinanceReceipt({
      bytes,
      contentType: file.type || "application/octet-stream",
      originalFilename: file.name,
      expenseId,
    });
    return jsonOk(
      request,
      {
        invoice_url: uploaded.view_url,
        storage_path: uploaded.storage_path,
      },
      { status: 201 }
    );
  } catch (e) {
    return jsonError(request, 400, {
      code: "upload_failed",
      message: e instanceof Error ? e.message : "Upload failed",
    });
  }
}
