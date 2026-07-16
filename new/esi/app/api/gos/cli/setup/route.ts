import { NextResponse } from "next/server";
import { env } from "@/config/env";
import { getCurrentUser, getServerAccessToken } from "@/lib/auth/session";
import { jsonError } from "@/lib/api/http-error";
import { requireGosWriteAccess } from "@/lib/gos/access";
import {
  GOS_CLI_SETUP_VERSION,
  buildGosCliUnixSetupSh,
  buildGosCliWindowsSetupCmd,
} from "@/lib/gos/cli-setup-script";

export const runtime = "nodejs";

function appOrigin(request: Request): string {
  const configured = env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, "");
  if (configured) return configured;
  return new URL(request.url).origin;
}

/**
 * GET /api/gos/cli/setup?platform=windows|unix
 * Authenticated only (Echo-style). Embeds session token into a private credentials
 * write on the user's machine. Never shown on a public page.
 */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user?.id) {
    return jsonError(request, 401, {
      code: "unauthorized",
      message: "Sign in to download GOS CLI setup",
    });
  }

  const access = await requireGosWriteAccess({ userId: user.id, email: user.email });
  if (!access.ok) {
    return jsonError(request, access.status, {
      code: access.code,
      message: access.error,
    });
  }

  const token = await getServerAccessToken();
  if (!token) {
    return jsonError(request, 401, {
      code: "no_session",
      message: "Sign in again, then retry setup",
    });
  }

  const url = new URL(request.url);
  const platform = (url.searchParams.get("platform") || "windows").toLowerCase();
  const origin = appOrigin(request);

  if (platform === "unix" || platform === "mac" || platform === "linux") {
    const body = buildGosCliUnixSetupSh(origin, token);
    return new NextResponse(body, {
      status: 200,
      headers: {
        "Content-Type": "text/x-shellscript; charset=utf-8",
        "Content-Disposition": `attachment; filename="GosCliSetup-v${GOS_CLI_SETUP_VERSION}.sh"`,
        "Cache-Control": "private, no-store",
        "X-Gos-Cli-Setup-Version": GOS_CLI_SETUP_VERSION,
      },
    });
  }

  const body = buildGosCliWindowsSetupCmd(origin, token);
  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename="GosCliSetup-v${GOS_CLI_SETUP_VERSION}.cmd"`,
      "Cache-Control": "private, no-store",
      "X-Gos-Cli-Setup-Version": GOS_CLI_SETUP_VERSION,
    },
  });
}
