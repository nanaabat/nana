import { getCurrentUser, getServerAccessToken, getServerRefreshToken } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireOooBetaAccess } from "@/lib/billing/require-ooo-beta-access";
import { env } from "@/config/env";
import { buildMistSetupCmd } from "@/lib/rhino/mist-install-script";
import {
  MIST_SETUP_VERSION,
  mistSetupFilename,
  mistSetupVersionPayload,
} from "@/lib/rhino/mist-setup-version";
import { buildMistSetupModelManifest } from "@/lib/ooo/mist-setup-model";
import { resolveOooCoreEndpoint } from "@/lib/ooo/session";

export const runtime = "nodejs";

/** Mist Setup - separate from Echo Setup; requires Echo plugin install. */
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
      const filename = mistSetupFilename(rhinoVersion);
      return new Response(buildMistSetupCmd(appUrl, token, rhinoVersion, refreshToken), {
        status: 200,
        headers: {
          "Content-Type": "application/octet-stream",
          "Content-Disposition": `attachment; filename="${filename}"`,
          "X-Mist-Setup-Version": MIST_SETUP_VERSION,
          "Cache-Control": "no-store",
        },
      });
    }

    return jsonOk(request, {
      app_url: appUrl,
      ooo_endpoint: oooEndpoint,
      mist_setup: mistSetupVersionPayload(),
      setup_model: buildMistSetupModelManifest(),
      prerequisite: "EchoSetup - run Echo Setup before Mist Setup",
      download_auto_url: `/api/rhino/mist/setup?download=auto&version=${rhinoVersion}`,
    });
  } catch (err) {
    console.error("[rhino/mist/setup]", err);
    return jsonError(request, 500, {
      code: "mist_setup_failed",
      message: "Mist Setup failed on the server. Refresh and try again.",
    });
  }
}
