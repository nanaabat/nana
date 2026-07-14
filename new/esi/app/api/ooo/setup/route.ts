import { getCurrentUser, getServerAccessToken, getServerRefreshToken } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireOooBetaAccess } from "@/lib/billing/require-ooo-beta-access";
import { env } from "@/config/env";
import { getEffectiveOOOEntitlements } from "@/lib/ooo/entitlements";
import { resolveEntitledProducts } from "@/lib/ooo/product-capabilities";
import { buildOooSetupCmd } from "@/lib/ooo/ooo-install-script";
import {
  OOO_SETUP_VERSION,
  buildOooSetupModelManifest,
  oooSetupFilename,
  oooSetupVersionPayload,
} from "@/lib/ooo/ooo-setup-model";
import { resolveOooCoreEndpoint } from "@/lib/ooo/session";

export const runtime = "nodejs";

/** OOO Setup - CAD + all entitled products (server-bound enable list). */
export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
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

    const entitlements = await getEffectiveOOOEntitlements(user?.id ?? null);
    const enableProducts = resolveEntitledProducts(entitlements);
    if (enableProducts.length === 0) {
      return jsonError(request, 403, {
        code: "no_entitled_products",
        message: "No OOO products entitled on this account.",
      });
    }

    const refreshToken = await getServerRefreshToken();
    const appUrl = env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");
    const url = new URL(request.url);
    const download = url.searchParams.get("download");
    const versionParam = url.searchParams.get("version")?.trim();
    const rhinoVersion: "7" | "8" = versionParam === "7" ? "7" : "8";
    const hostsParam = url.searchParams.get("hosts")?.trim() === "rhino" ? "rhino" : "all";
    const oooEndpoint = resolveOooCoreEndpoint();

    if (download === "auto" || download === "cmd") {
      const filename = oooSetupFilename(hostsParam);
      return new Response(
        buildOooSetupCmd(appUrl, token, enableProducts, rhinoVersion, refreshToken),
        {
          status: 200,
          headers: {
            "Content-Type": "application/octet-stream",
            "Content-Disposition": `attachment; filename="${filename}"`,
            "X-OOO-Setup-Version": OOO_SETUP_VERSION,
            "X-OOO-Enable-Products": enableProducts.join(","),
            "Cache-Control": "no-store",
          },
        },
      );
    }

    return jsonOk(request, {
      app_url: appUrl,
      ooo_endpoint: oooEndpoint,
      ooo_setup: oooSetupVersionPayload(enableProducts),
      setup_model: buildOooSetupModelManifest(enableProducts),
      download_auto_url: `/api/ooo/setup?download=auto&hosts=${hostsParam}&version=${rhinoVersion}`,
    });
  } catch (err) {
    console.error("[ooo/setup]", err);
    return jsonError(request, 500, {
      code: "ooo_setup_failed",
      message: "OOO Setup failed on the server. Refresh and try again.",
    });
  }
}
