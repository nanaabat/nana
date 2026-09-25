import { getCurrentUser, getServerAccessToken, getServerRefreshToken } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireOooBetaAccess } from "@/lib/billing/require-ooo-beta-access";
import { ECHO_ENGINE_PROFILE_ID } from "@/lib/echo/host-lanes";
import { env } from "@/config/env";
import {
  buildIllustratorEchoSetupCmd,
  buildIllustratorFullInstallScript,
} from "@/lib/illustrator/install-script";
import {
  ILLUSTRATOR_ECHO_SETUP_VERSION,
  illustratorEchoSetupFilename,
  illustratorEchoSetupVersionPayload,
} from "@/lib/illustrator/echo-setup-version";
import { isEmailAdmin } from "@/lib/auth/require-admin";
import { resolvePlanForUser } from "@/lib/billing/resolve-plan";
import { isFeatureEnabled } from "@/lib/features/flags";
import { heyDoodTeacherAllowed } from "@/lib/ooo/hey-dood-session";
import { heyDoodVisionAllowed } from "@/lib/ooo/hey-dood-vision";
import { resolveOooCoreEndpoint } from "@/lib/ooo/session";
import { parseDoodBuddyParam } from "@/lib/rhino/echo-setup-version";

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

/** Paid beta: Illustrator Echo setup (shared ~/.esi/config.json + UXP sideload). */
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
    const oooEndpoint = resolveOooCoreEndpoint();
    const buddy = parseDoodBuddyParam(url.searchParams.get("buddy"));

    // Doud (voice buddy) download stays behind the hey_dood ring or ESI_HEY_DOOD=1.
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
      return new Response(buildIllustratorFullInstallScript(appUrl, token, refreshToken, buddy), {
        status: 200,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Content-Disposition": 'attachment; filename="EchoSetup-Illustrator.ps1"',
        },
      });
    }

    if (download === "auto" || download === "cmd") {
      const filename = illustratorEchoSetupFilename(buddy);
      return new Response(buildIllustratorEchoSetupCmd(appUrl, token, refreshToken, buddy), {
        status: 200,
        headers: {
          "Content-Type": "application/octet-stream",
          "Content-Disposition": `attachment; filename="${filename}"`,
          "X-Echo-Setup-Version": ILLUSTRATOR_ECHO_SETUP_VERSION,
          "X-Dood-Buddy": buddy,
          "Cache-Control": "no-store",
        },
      });
    }

    return jsonOk(request, {
      host: "illustrator",
      app_url: appUrl,
      ooo_endpoint: oooEndpoint,
      engine_profile_id: ECHO_ENGINE_PROFILE_ID,
      access_token: token,
      config_path: "~/.esi/config.json",
      plugin_docs: "ooo/connectors/ooo-for-adobe/illustrator/README.md",
      echo_setup: illustratorEchoSetupVersionPayload(),
      download_auto_url: "/api/illustrator/setup?download=auto",
      download_auto_doud_url: "/api/illustrator/setup?download=auto&buddy=voice",
      download_config_url: "/api/illustrator/setup?download=config",
      download_install_url: "/api/illustrator/setup?download=install",
      illustrator_download_url: "/api/illustrator/download",
    });
  } catch (err) {
    console.error("[illustrator/setup]", err);
    return jsonError(request, 500, {
      code: "setup_failed",
      message: "Illustrator setup failed on the server. Refresh and try again.",
    });
  }
}
