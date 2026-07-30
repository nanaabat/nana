import { getCurrentUser, getServerAccessToken, getServerRefreshToken } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireOooBetaAccess } from "@/lib/billing/require-ooo-beta-access";
import { ECHO_ENGINE_PROFILE_ID } from "@/lib/echo/host-lanes";
import { env } from "@/config/env";
import { buildRevitEchoSetupCmd, buildRevitFullInstallScript } from "@/lib/revit/install-script";
import {
  parseRevitVersionParam,
  REVIT_ECHO_SETUP_VERSION,
  revitEchoSetupFilename,
  revitEchoSetupVersionPayload,
  SUPPORTED_REVIT_VERSIONS,
} from "@/lib/revit/revit-versions";
import { resolveOooCoreEndpoint } from "@/lib/ooo/session";

export const runtime = "nodejs";

function buildConfigJson(
  appUrl: string,
  accessToken: string,
  refreshToken?: string | null,
  oooEndpoint?: string,
): string {
  return JSON.stringify(
    {
      appUrl,
      accessToken,
      ...(refreshToken ? { refreshToken } : {}),
      ...(oooEndpoint ? { ooo_endpoint: oooEndpoint } : {}),
    },
    null,
    2,
  );
}

/** Paid beta: Revit Echo setup (shared ~/.esi/config.json + Revit add-in install). */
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
    const versionParam = url.searchParams.get("version")?.trim() ?? null;
    const revitYear = parseRevitVersionParam(versionParam) ?? "2027";
    const oooEndpoint = resolveOooCoreEndpoint();

    if (download === "config") {
      return new Response(buildConfigJson(appUrl, token, refreshToken, oooEndpoint || undefined), {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": 'attachment; filename="config.json"',
        },
      });
    }

    if (download === "install") {
      return new Response(
        buildRevitFullInstallScript(appUrl, token, revitYear, refreshToken),
        {
          status: 200,
          headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Content-Disposition": 'attachment; filename="EchoSetup-Revit.ps1"',
          },
        },
      );
    }

    if (download === "auto" || download === "cmd") {
      const filename = revitEchoSetupFilename(revitYear);
      return new Response(buildRevitEchoSetupCmd(appUrl, token, revitYear, refreshToken), {
        status: 200,
        headers: {
          "Content-Type": "application/octet-stream",
          "Content-Disposition": `attachment; filename="${filename}"`,
          "X-Echo-Setup-Version": REVIT_ECHO_SETUP_VERSION,
          "Cache-Control": "no-store",
        },
      });
    }

    return jsonOk(request, {
      host: "revit",
      app_url: appUrl,
      ooo_endpoint: oooEndpoint,
      engine_profile_id: ECHO_ENGINE_PROFILE_ID,
      access_token: token,
      config_path: "~/.esi/config.json",
      plugin_docs: "ooo/connectors/ooo-for-revit/README.md",
      echo_setup: revitEchoSetupVersionPayload(),
      download_auto_url: "/api/revit/setup?download=auto",
      download_config_url: "/api/revit/setup?download=config",
      download_install_url: "/api/revit/setup?download=install",
      revit_download_url: "/api/revit/download?version=2027&format=zip",
      supported_revit_versions: [...SUPPORTED_REVIT_VERSIONS],
    });
  } catch (err) {
    console.error("[revit/setup]", err);
    return jsonError(request, 500, {
      code: "setup_failed",
      message: "Revit setup failed on the server. Refresh and try again.",
    });
  }
}
