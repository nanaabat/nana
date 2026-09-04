import { getCurrentUser } from "@/lib/auth/session";
import { jsonOk } from "@/lib/api/http-error";
import { env } from "@/config/env";
import { getEffectiveOOOEntitlements } from "@/lib/ooo/entitlements";
import { resolveEntitledProducts } from "@/lib/ooo/product-capabilities";
import { filterDoodSkusForHost } from "@/lib/ooo/dood-host-skus";
import {
  buildOooSetupModelManifest,
  oooSetupVersionPayload,
} from "@/lib/ooo/ooo-setup-model";

export const runtime = "nodejs";

/** Public-ish version probe; enable_products empty when anonymous. Host-filtered. */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  const appUrl = env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");
  let enableProducts: ReturnType<typeof resolveEntitledProducts> = [];
  if (user?.id) {
    const entitlements = await getEffectiveOOOEntitlements(user.id);
    enableProducts = filterDoodSkusForHost(
      resolveEntitledProducts(entitlements),
      appUrl,
    );
  }
  return jsonOk(request, {
    ...oooSetupVersionPayload(enableProducts),
    setup_model: buildOooSetupModelManifest(enableProducts),
  });
}
