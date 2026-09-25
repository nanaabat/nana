import { getCurrentUser } from "@/lib/auth/session";
import { isEmailAdmin } from "@/lib/auth/require-admin";
import { jsonOk } from "@/lib/api/http-error";
import { resolvePlanForUser } from "@/lib/billing/resolve-plan";
import { env } from "@/config/env";
import { isFeatureEnabled } from "@/lib/features/flags";
import { getEffectiveOOOEntitlements } from "@/lib/ooo/entitlements";
import { resolveEntitledProducts } from "@/lib/ooo/product-capabilities";
import { filterDoodSkusForHost } from "@/lib/ooo/dood-host-skus";
import { heyDoodTeacherAllowed } from "@/lib/ooo/hey-dood-session";
import { heyDoodVisionAllowed } from "@/lib/ooo/hey-dood-vision";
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
  let doudVoice = false;
  if (user?.id) {
    const entitlements = await getEffectiveOOOEntitlements(user.id);
    enableProducts = filterDoodSkusForHost(
      resolveEntitledProducts(entitlements),
      appUrl,
    );
    const ring = await isFeatureEnabled("hey_dood", {
      userId: user.id,
      email: user.email,
    });
    const plan = await resolvePlanForUser(user.id, user.email);
    const staff = user.email ? await isEmailAdmin(user.email) : false;
    doudVoice = heyDoodVisionAllowed({
      ringAllowed: heyDoodTeacherAllowed({
        ringAllowed: ring.allowed,
        plan,
        isStaff: staff,
      }),
      devSwitch: env.ESI_HEY_DOOD === "1",
    });
  }
  return jsonOk(request, {
    ...oooSetupVersionPayload(enableProducts),
    setup_model: buildOooSetupModelManifest(enableProducts),
    doud_voice: doudVoice,
  });
}
