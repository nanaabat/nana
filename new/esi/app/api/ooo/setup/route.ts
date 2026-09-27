import { getCurrentUser, getServerAccessToken, getServerRefreshToken } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { doodInstallerProducts } from "@/lib/billing/plan-model-access";
import { requireOooBetaAccess } from "@/lib/billing/require-ooo-beta-access";
import { requireOooBetaAccessForDownload } from "@/lib/billing/require-ooo-beta-download";
import { resolvePlanForUser } from "@/lib/billing/resolve-plan";
import { fetchUserSubscription } from "@/lib/db/subscriptions";
import { env } from "@/config/env";
import { isEmailAdmin } from "@/lib/auth/require-admin";
import { isFeatureEnabled } from "@/lib/features/flags";
import { getEffectiveOOOEntitlements } from "@/lib/ooo/entitlements";
import { resolveEntitledProducts } from "@/lib/ooo/product-capabilities";
import { buildOooSetupCmd } from "@/lib/ooo/ooo-install-script";
import {
  OOO_SETUP_VERSION,
  buildOooSetupModelManifest,
  oooSetupFilename,
  oooSetupVersionPayload,
} from "@/lib/ooo/ooo-setup-model";
import { parseOooSetupHosts } from "@/lib/ooo/setup-hosts";
import { heyDoodBuddyForDownload, heyDoodTeacherAllowed } from "@/lib/ooo/hey-dood-session";
import { heyDoodVisionAllowed } from "@/lib/ooo/hey-dood-vision";
import { resolveOooCoreEndpoint } from "@/lib/ooo/session";
import { filterDoodSkusForHost } from "@/lib/ooo/dood-host-skus";

export const runtime = "nodejs";

/** OOO Setup - CAD + host-allowed entitled products (server-bound enable list). */
export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    const url = new URL(request.url);
    const download = url.searchParams.get("download");
    const isDownload = download === "auto" || download === "cmd";

    // Downloads: light access (subscription only). Skip full session build for fast TTFB.
    if (isDownload) {
      const access = await requireOooBetaAccessForDownload(
        request,
        user?.id ?? null,
        user?.email,
      );
      if (!access.ok) return access.response;

      const token = await getServerAccessToken();
      if (!token) {
        return jsonError(request, 401, {
          code: "no_session",
          message: "Sign in again, then retry.",
        });
      }

      const refreshToken = await getServerRefreshToken();
      const appUrl = env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");
      const hostsParam = parseOooSetupHosts(url.searchParams.get("hosts"));
      const downloadEmail = access.email ?? user?.email ?? null;
      const plan = await resolvePlanForUser(access.userId, downloadEmail);
      const subRow = await fetchUserSubscription(access.userId);
      const enableProducts = filterDoodSkusForHost(
        doodInstallerProducts(
          plan,
          subRow?.product,
          resolveEntitledProducts(access.entitlements),
        ),
        appUrl,
      );
      if (enableProducts.length === 0) {
        return jsonError(request, 403, {
          code: "no_entitled_products",
          message: "No OOO products entitled on this account.",
        });
      }

      const ring = await isFeatureEnabled("hey_dood", {
        userId: access.userId,
        email: downloadEmail,
      });
      const staff = downloadEmail ? await isEmailAdmin(downloadEmail) : false;
      const voiceOpen = heyDoodVisionAllowed({
        ringAllowed: heyDoodTeacherAllowed({
          ringAllowed: ring.allowed,
          plan,
          isStaff: staff,
        }),
        devSwitch: env.ESI_HEY_DOOD === "1",
      });
      const buddy = heyDoodBuddyForDownload(url.searchParams.get("buddy"), voiceOpen);
      if (buddy === "voice" && !voiceOpen) {
        return jsonError(request, 403, {
          code: "hey_dood_protected",
          message: "The Doud voice download is not open for this account yet. Download the normal Doud build.",
        });
      }

      const filename = oooSetupFilename(hostsParam, buddy);
      return new Response(
        buildOooSetupCmd(appUrl, token, enableProducts, hostsParam, refreshToken, buddy),
        {
          status: 200,
          headers: {
            "Content-Type": "application/octet-stream",
            "Content-Disposition": `attachment; filename="${filename}"`,
            "X-OOO-Setup-Version": OOO_SETUP_VERSION,
            "X-OOO-Enable-Products": enableProducts.join(","),
            "X-OOO-Setup-Hosts": hostsParam,
            "X-Dood-Buddy": buddy,
            "Cache-Control": "no-store",
          },
        },
      );
    }

    const access = await requireOooBetaAccess(request, user?.id ?? null, user?.email, {
      allowWithoutHostedCore: true,
    });
    if (!access.ok) return access.response;

    const token = await getServerAccessToken();
    if (!token) {
      return jsonError(request, 401, {
        code: "no_session",
        message: "Sign in again, then retry.",
      });
    }

    const appUrl = env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");
    const hostsParam = parseOooSetupHosts(url.searchParams.get("hosts"));
    const oooEndpoint = resolveOooCoreEndpoint();

    const entitlements = await getEffectiveOOOEntitlements(user?.id ?? null);
    const plan = user?.id ? await resolvePlanForUser(user.id, user.email) : "free";
    const subRow = user?.id ? await fetchUserSubscription(user.id) : null;
    const enableProducts = filterDoodSkusForHost(
      doodInstallerProducts(
        plan,
        subRow?.product,
        resolveEntitledProducts(entitlements),
      ),
      appUrl,
    );
    if (enableProducts.length === 0) {
      return jsonError(request, 403, {
        code: "no_entitled_products",
        message: "No OOO products entitled on this account.",
      });
    }

    return jsonOk(request, {
      app_url: appUrl,
      ooo_endpoint: oooEndpoint,
      ooo_setup: oooSetupVersionPayload(enableProducts),
      setup_model: buildOooSetupModelManifest(enableProducts),
      hosts: hostsParam,
      download_auto_url: `/api/ooo/setup?download=auto&hosts=${hostsParam}`,
      download_auto_doud_url: `/api/ooo/setup?download=auto&hosts=${hostsParam}&buddy=voice`,
    });
  } catch (err) {
    console.error("[ooo/setup]", err);
    return jsonError(request, 500, {
      code: "ooo_setup_failed",
      message: "OOO Setup failed on the server. Refresh and try again.",
    });
  }
}
