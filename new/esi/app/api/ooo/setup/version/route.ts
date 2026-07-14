import { getCurrentUser } from "@/lib/auth/session";
import { jsonOk } from "@/lib/api/http-error";
import { getEffectiveOOOEntitlements } from "@/lib/ooo/entitlements";
import { resolveEntitledProducts } from "@/lib/ooo/product-capabilities";
import {
  buildOooSetupModelManifest,
  oooSetupVersionPayload,
} from "@/lib/ooo/ooo-setup-model";

export const runtime = "nodejs";

/** Public-ish version probe; enable_products empty when anonymous. */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  let enableProducts: ReturnType<typeof resolveEntitledProducts> = [];
  if (user?.id) {
    const entitlements = await getEffectiveOOOEntitlements(user.id);
    enableProducts = resolveEntitledProducts(entitlements);
  }
  return jsonOk(request, {
    ...oooSetupVersionPayload(enableProducts),
    setup_model: buildOooSetupModelManifest(enableProducts),
  });
}
