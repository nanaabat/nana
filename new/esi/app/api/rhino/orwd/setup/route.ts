import { getCurrentUser, getServerAccessToken, getServerRefreshToken } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireOooBetaAccess } from "@/lib/billing/require-ooo-beta-access";
import { env } from "@/config/env";
import { buildOrwdSetupCmd } from "@/lib/rhino/orwd-install-script";
import {
  ORWD_SETUP_VERSION,
  orwdSetupFilename,
  orwdSetupVersionPayload,
} from "@/lib/rhino/orwd-setup-version";
import { buildOrwdSetupModelManifest } from "@/lib/ooo/orwd-setup-model";
import { resolveOooCoreEndpoint } from "@/lib/ooo/session";

export const runtime = "nodejs";

/** ORWD Setup - separate from Echo Setup; Echo optional (recommended for warm memory). */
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

    const refreshToken = await getServerRefreshToken();
    const appUrl = env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");
    const url = new URL(request.url);
    const download = url.searchParams.get("download");
    const versionParam = url.searchParams.get("version")?.trim();
    const rhinoVersion: "7" | "8" = versionParam === "7" ? "7" : "8";
    const oooEndpoint = resolveOooCoreEndpoint();

    if (download === "auto" || download === "cmd") {
      const filename = orwdSetupFilename(rhinoVersion);
      return new Response(buildOrwdSetupCmd(appUrl, token, rhinoVersion, refreshToken), {
        status: 200,
        headers: {
          "Content-Type": "application/octet-stream",
          "Content-Disposition": `attachment; filename="${filename}"`,
          "X-ORWD-Setup-Version": ORWD_SETUP_VERSION,
          "Cache-Control": "no-store",
        },
      });
    }

    return jsonOk(request, {
      app_url: appUrl,
      ooo_endpoint: oooEndpoint,
      orwd_setup: orwdSetupVersionPayload(),
      setup_model: buildOrwdSetupModelManifest(),
      prerequisite: "EchoSetup — run Echo Setup before ORWD Setup",
      download_auto_url: `/api/rhino/orwd/setup?download=auto&version=${rhinoVersion}`,
    });
  } catch (err) {
    console.error("[rhino/orwd/setup]", err);
    return jsonError(request, 500, {
      code: "orwd_setup_failed",
      message: "ORWD Setup failed on the server. Refresh and try again.",
    });
  }
}
