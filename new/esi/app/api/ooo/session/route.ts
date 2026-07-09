import { getCurrentUser } from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/auth/supabase-config";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { buildOooSessionPayload } from "@/lib/ooo/session";

/**
 * Authenticated OOO session — load after Esi sign-in.
 * Connectors and Chronicle UI read entitlements, endpoint, and engine profiles.
 * Local preview: when Supabase is not configured, returns deployment-ceiling session (no login).
 */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user && isSupabaseConfigured()) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }

  const session = await buildOooSessionPayload(user?.id ?? null, user?.email);
  return jsonOk(request, {
    ...session,
    ...(!user && !isSupabaseConfigured() ? { dev_preview: true as const } : {}),
  });
}
