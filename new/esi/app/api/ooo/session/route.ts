import { getCurrentUser } from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/auth/supabase-config";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { buildOooSessionPayload } from "@/lib/ooo/session";
import { resolvePreferredHostModelId } from "@/lib/ooo/host-model-pref";
import {
  OOO_LOCAL_PRODUCTS_HEADER,
  parseLocalProductsHeader,
} from "@/lib/ooo/local-products";

/**
 * Authenticated OOO session load after Esi sign-in.
 * Connectors and Chronicle UI read entitlements, endpoint, host models, and active capabilities.
 * Host model preference: header → server user pref → cookie → default entitled.
 * CAD may send x-ooo-local-products so host_models = entitled ∩ local.
 */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user && isSupabaseConfigured()) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }

  const preferred = await resolvePreferredHostModelId(request, user?.id ?? null);
  const localProducts = parseLocalProductsHeader(
    request.headers.get(OOO_LOCAL_PRODUCTS_HEADER),
  );

  const session = await buildOooSessionPayload(user?.id ?? null, user?.email, preferred, {
    localProducts,
  });
  return jsonOk(request, {
    ...session,
    ...(!user && !isSupabaseConfigured() ? { dev_preview: true as const } : {}),
  });
}
