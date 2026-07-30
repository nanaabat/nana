import { NextResponse } from "next/server";
import { jsonError } from "@/lib/api/http-error";
import { requireAdminCapability } from "@/lib/auth/require-capability";
import {
  createFinanceReceiptSignedUrl,
  sanitizeReceiptPath,
} from "@/lib/db/admin-finance-receipts";

export async function GET(request: Request) {
  const gate = await requireAdminCapability(request, "company_finance");
  if (!gate.ok) return gate.response;

  const url = new URL(request.url);
  const path = sanitizeReceiptPath(url.searchParams.get("path") ?? "");
  if (!path) {
    return jsonError(request, 400, { code: "invalid_path", message: "Invalid receipt path" });
  }

  try {
    const signed = await createFinanceReceiptSignedUrl(path);
    if (!signed) {
      return jsonError(request, 502, {
        code: "sign_failed",
        message: "Could not sign receipt URL",
      });
    }
    return NextResponse.redirect(signed);
  } catch (e) {
    return jsonError(request, 500, {
      code: "view_failed",
      message: e instanceof Error ? e.message : "Could not load receipt",
    });
  }
}
