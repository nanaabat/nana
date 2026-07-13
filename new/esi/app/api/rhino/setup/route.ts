import { getCurrentUser, getServerAccessToken, getServerRefreshToken } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireOooBetaAccess } from "@/lib/billing/require-ooo-beta-access";
import { env } from "@/config/env";
import { buildEchoSetupCmd, buildFullInstallScript } from "@/lib/rhino/install-script";
import {
  ECHO_SETUP_VERSION,
  echoSetupFilename,
  echoSetupVersionPayload,
} from "@/lib/rhino/echo-setup-version";
import { resolveOooCoreEndpoint } from "@/lib/ooo/session";

function buildSetupScript(
  appUrl: string,
  accessToken: string,
  refreshToken?: string | null,
  oooEndpoint?: string | null,
): string {
  const config = {
    appUrl,
    accessToken,
    ...(refreshToken ? { refreshToken } : {}),
    ...(oooEndpoint ? { ooo_endpoint: oooEndpoint } : {}),
  };
  return `# Esi → Echo setup (generated)
$dir = Join-Path $env:USERPROFILE ".esi"
New-Item -ItemType Directory -Force -Path $dir | Out-Null
@'
${JSON.stringify(config, null, 2)}
'@ | Set-Content -Path (Join-Path $dir "config.json") -Encoding UTF8
Write-Host "Echo authorized (refreshToken: ${refreshToken ? "yes" : "NO — re-download while signed in"}). Open Rhino — History resumes without wiping on reconnect."
`;
}

function buildConfigJson(
  appUrl: string,
  accessToken: string,
  refreshToken?: string | null,
  oooEndpoint?: string | null,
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

export const runtime = "nodejs";

/** Paid beta handoff: config + optional silent Rhino plugin install. */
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

    if (download === "config") {
      return new Response(buildConfigJson(appUrl, token, refreshToken, oooEndpoint || null), {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": 'attachment; filename="config.json"',
        },
      });
    }

    if (download === "script") {
      return new Response(buildSetupScript(appUrl, token, refreshToken, oooEndpoint || null), {
        status: 200,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Content-Disposition": 'attachment; filename="esi-rhino-setup.ps1"',
        },
      });
    }

    if (download === "auto" || download === "cmd") {
      const filename = echoSetupFilename(rhinoVersion);
      return new Response(buildEchoSetupCmd(appUrl, token, rhinoVersion, refreshToken), {
        status: 200,
        headers: {
          "Content-Type": "application/octet-stream",
          "Content-Disposition": `attachment; filename="${filename}"`,
          "X-Echo-Setup-Version": ECHO_SETUP_VERSION,
          "Cache-Control": "no-store",
        },
      });
    }

    if (download === "install") {
      return new Response(buildFullInstallScript(appUrl, token, rhinoVersion, refreshToken), {
        status: 200,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Content-Disposition": 'attachment; filename="EchoSetup.ps1"',
        },
      });
    }

    return jsonOk(request, {
      app_url: appUrl,
      ooo_endpoint: oooEndpoint,
      access_token: token,
      config_path: "~/.esi/config.json",
      plugin_docs: "ooo/connectors/ooo-for-rhino/README.md",
      echo_setup: echoSetupVersionPayload(),
      download_auto_url: "/api/rhino/setup?download=auto",
      download_config_url: "/api/rhino/setup?download=config",
      download_install_url: "/api/rhino/setup?download=install",
      rhino_download_url: "/api/rhino/download?version=8&format=rhp",
      supported_rhino_versions: ["8", "7"],
    });
  } catch (err) {
    console.error("[rhino/setup]", err);
    return jsonError(request, 500, {
      code: "setup_failed",
      message: "Setup failed on the server. Refresh the page and try again.",
    });
  }
}
