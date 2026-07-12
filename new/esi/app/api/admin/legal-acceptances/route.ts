import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireAdminCapability } from "@/lib/auth/require-capability";
import { listLegalAcceptances } from "@/lib/db/legal-acceptances";

/** Admin: list per-person legal acceptance records. */
export async function GET(request: Request) {
  const gate = await requireAdminCapability(request, "beta_program");
  if (!gate.ok) return gate.response;

  const url = new URL(request.url);
  const docSlug = url.searchParams.get("doc")?.trim() || undefined;
  const email = url.searchParams.get("email")?.trim() || undefined;
  const limitRaw = Number(url.searchParams.get("limit") ?? "100");
  const limit = Number.isFinite(limitRaw) ? limitRaw : 100;

  const rows = await listLegalAcceptances({ limit, docSlug, email });
  return jsonOk(request, { acceptances: rows, count: rows.length });
}
