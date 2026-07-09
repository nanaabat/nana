import { getCurrentUser } from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/auth/supabase-config";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { buildOOOEngineManifest } from "@/lib/ooo/engine-manifest";

/**
 * OOO engine registry — not a public marketing surface.
 * Requires a signed-in session (or local preview when Supabase is unset).
 * Do not link this URL from public docs.
 */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user && isSupabaseConfigured()) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }

  const body = buildOOOEngineManifest();
  const res = jsonOk(request, body);
  res.headers.set("Cache-Control", "private, no-store");
  return res;
}
