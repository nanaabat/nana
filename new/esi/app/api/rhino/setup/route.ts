import { getCurrentUser, getServerAccessToken, getServerRefreshToken } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireOooBetaAccess } from "@/lib/billing/require-ooo-beta-access";
import { env } from "@/config/env";
import {
  buildEchoProfilePersistPsFragment,
  resolveEchoProfileId,
} from "@/lib/echo/echo-host-profiles";
import { isFeatureEnabled } from "@/lib/features/flags";
import { buildEchoSetupCmd, buildFullInstallScript } from "@/lib/rhino/install-script";
import { buildEchoSetupCommand } from "@/lib/rhino/install-script-mac";
import {
  ECHO_SETUP_VERSION,
  echoSetupFilename,
  echoSetupFilenameMac,
  echoSetupVersionPayload,
  parseDoodBuddyParam,
} from "@/lib/rhino/echo-setup-version";
import { parseRhinoPlatformParam } from "@/lib/rhino/plugin-release";
import { isEmailAdmin } from "@/lib/auth/require-admin";
import { resolvePlanForUser } from "@/lib/billing/resolve-plan";
import { heyDoodTeacherAllowed } from "@/lib/ooo/hey-dood-session";
import { heyDoodVisionAllowed } from "@/lib/ooo/hey-dood-vision";
import { resolveOooCoreEndpoint } from "@/lib/ooo/session";

function buildSetupScript(
  appUrl: string,
  accessToken: string,
  refreshToken?: string | null,
  oooEndpoint?: string | null,
): string {
  const profileId = resolveEchoProfileId(appUrl);
  const config = {
    appUrl,
    accessToken,
    ...(refreshToken ? { refreshToken } : {}),
    ...(oooEndpoint ? { ooo_endpoint: oooEndpoint } : {}),
    activeProfile: profileId,
  };
  const safeAppUrl = appUrl.replace(/'/g, "''");
  return `# Esi -> Echo setup (generated)
$esiDir = Join-Path $env:USERPROFILE ".esi"
New-Item -ItemType Directory -Force -Path $esiDir | Out-Null
${buildEchoProfilePersistPsFragment()}
$AppUrl = '${safeAppUrl}'
$table = @{
  appUrl = $AppUrl
  accessToken = '${accessToken.replace(/'/g, "''")}'
}
${refreshToken ? `$table.refreshToken = '${refreshToken.replace(/'/g, "''")}'` : ""}
${oooEndpoint ? `$table.ooo_endpoint = '${oooEndpoint.replace(/'/g, "''")}'` : ""}
Save-EchoHostProfile $table $AppUrl
Write-Host "Echo authorized (refreshToken: ${refreshToken ? "yes" : "NO - re-download while signed in"}). Open Rhino - History resumes without wiping on reconnect."
`;
}

function buildConfigJson(
  appUrl: string,
  accessToken: string,
  refreshToken?: string | null,
  oooEndpoint?: string | null,
): string {
  const profileId = resolveEchoProfileId(appUrl);
  return JSON.stringify(
    {
      appUrl,
      accessToken,
      ...(refreshToken ? { refreshToken } : {}),
      ...(oooEndpoint ? { ooo_endpoint: oooEndpoint } : {}),
      activeProfile: profileId,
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
    const platform = parseRhinoPlatformParam(url.searchParams.get("platform"));
    const oooEndpoint = resolveOooCoreEndpoint();
    const buddy = parseDoodBuddyParam(url.searchParams.get("buddy"));

    // Doud (voice buddy) download stays behind the hey_dood ring or ESI_HEY_DOOD=1.
    // The quiet download is the normal Dood and needs no ring.
    if (buddy === "voice") {
      const ring = user
        ? await isFeatureEnabled("hey_dood", { userId: user.id, email: user.email })
        : { allowed: false };
      const staff = user?.email ? await isEmailAdmin(user.email) : false;
      const plan = user?.id ? await resolvePlanForUser(user.id, user.email) : "free";
      if (
        !heyDoodVisionAllowed({
          ringAllowed: heyDoodTeacherAllowed({
            ringAllowed: ring.allowed,
            plan,
            isStaff: staff,
          }),
          devSwitch: env.ESI_HEY_DOOD === "1",
        })
      ) {
        return jsonError(request, 403, {
          code: "hey_dood_protected",
          message: "The Doud download is not open for this account yet. Download the normal Dood.",
        });
      }
    }

    if (platform === "mac" && rhinoVersion === "7") {
      return jsonError(request, 400, {
        code: "rhino7_mac_unsupported",
        message: "Echo on macOS supports Rhino 8 only. Download with version=8&platform=mac.",
      });
    }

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

    if (download === "auto" || download === "cmd" || download === "command") {
      if (platform === "mac") {
        const filename = echoSetupFilenameMac(buddy);
        return new Response(buildEchoSetupCommand(appUrl, token, refreshToken, buddy), {
          status: 200,
          headers: {
            "Content-Type": "application/x-sh",
            "Content-Disposition": `attachment; filename="${filename}"`,
            "X-Echo-Setup-Version": ECHO_SETUP_VERSION,
            "X-Echo-Setup-Platform": "mac",
            "X-Dood-Buddy": buddy,
            "Cache-Control": "no-store, no-cache, must-revalidate",
            Pragma: "no-cache",
          },
        });
      }

      const filename = echoSetupFilename(rhinoVersion, buddy);
      return new Response(buildEchoSetupCmd(appUrl, token, rhinoVersion, refreshToken, buddy), {
        status: 200,
        headers: {
          "Content-Type": "application/octet-stream",
          "Content-Disposition": `attachment; filename="${filename}"`,
          "X-Echo-Setup-Version": ECHO_SETUP_VERSION,
          "X-Echo-Setup-Platform": "windows",
          "X-Dood-Buddy": buddy,
          "Cache-Control": "no-store, no-cache, must-revalidate",
          Pragma: "no-cache",
        },
      });
    }

    if (download === "install") {
      if (platform === "mac") {
        return new Response(buildEchoSetupCommand(appUrl, token, refreshToken, buddy), {
          status: 200,
          headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Content-Disposition": 'attachment; filename="DoodSetup.command"',
            "X-Echo-Setup-Version": ECHO_SETUP_VERSION,
            "X-Echo-Setup-Platform": "mac",
          },
        });
      }
      return new Response(buildFullInstallScript(appUrl, token, rhinoVersion, refreshToken, buddy), {
        status: 200,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Content-Disposition": 'attachment; filename="DoodSetup.ps1"',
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
      download_auto_mac_url: "/api/rhino/setup?download=auto&version=8&platform=mac",
      download_auto_doud_url: "/api/rhino/setup?download=auto&buddy=voice",
      download_config_url: "/api/rhino/setup?download=config",
      download_install_url: "/api/rhino/setup?download=install",
      rhino_download_url: "/api/rhino/download?version=8&format=rhp",
      rhino_download_mac_url: "/api/rhino/download?version=8&format=zip&platform=mac",
      supported_rhino_versions: ["8", "7"],
      supported_platforms: ["windows", "mac"],
    });
  } catch (err) {
    console.error("[rhino/setup]", err);
    return jsonError(request, 500, {
      code: "setup_failed",
      message: "Setup failed on the server. Refresh the page and try again.",
    });
  }
}
