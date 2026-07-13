import { getCurrentUser, getServerAccessToken, getServerRefreshToken } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireOooBetaAccess } from "@/lib/billing/require-ooo-beta-access";
import { echoHostsForSetup } from "@/lib/echo/host-lanes";
import {
  buildEchoSetupV2Cmd,
  buildEchoSetupV2Script,
} from "@/lib/echo/echo-setup-v2";
import {
  ECHO_SETUP_V2_VERSION,
  echoSetupV2Filename,
  echoSetupV2VersionPayload,
} from "@/lib/echo/echo-setup-v2-version";
import { env } from "@/config/env";
import { resolveOooCoreEndpoint } from "@/lib/ooo/session";

export const runtime = "nodejs";

/** Paid beta: EchoSetup v2 — authorize once, install all detected live hosts. */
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
    const includedHosts = echoHostsForSetup().map((h) => h.tool);
    const oooEndpoint = resolveOooCoreEndpoint();

    if (download === "install") {
      return new Response(buildEchoSetupV2Script(appUrl, token, refreshToken), {
        status: 200,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Content-Disposition": 'attachment; filename="EchoSetup-v2.ps1"',
        },
      });
    }

    if (download === "auto" || download === "cmd") {
      const filename = echoSetupV2Filename();
      return new Response(buildEchoSetupV2Cmd(appUrl, token, refreshToken), {
        status: 200,
        headers: {
          "Content-Type": "application/octet-stream",
          "Content-Disposition": `attachment; filename="${filename}"`,
          "X-Echo-Setup-Version": ECHO_SETUP_V2_VERSION,
          "Cache-Control": "no-store",
        },
      });
    }

    return jsonOk(request, {
      kind: "unified",
      app_url: appUrl,
      ooo_endpoint: oooEndpoint,
      echo_setup: echoSetupV2VersionPayload(includedHosts),
      download_auto_url: "/api/echo/setup?download=auto",
      download_install_url: "/api/echo/setup?download=install",
      hosts_manifest_url: "/api/echo/hosts",
      included_hosts: includedHosts,
    });
  } catch (err) {
    console.error("[echo/setup]", err);
    return jsonError(request, 500, {
      code: "setup_failed",
      message: "Unified Echo setup failed on the server. Refresh and try again.",
    });
  }
}
