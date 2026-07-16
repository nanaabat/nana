import { NextResponse } from "next/server";
import { env } from "@/config/env";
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
 * One-click setup script (Echo-style). Zip package remains at /api/gos/cli/download.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const platform = (url.searchParams.get("platform") || "windows").toLowerCase();
  const origin = appOrigin(request);

  if (platform === "unix" || platform === "mac" || platform === "linux") {
    const body = buildGosCliUnixSetupSh(origin);
    return new NextResponse(body, {
      status: 200,
      headers: {
        "Content-Type": "text/x-shellscript; charset=utf-8",
        "Content-Disposition": `attachment; filename="GosCliSetup-v${GOS_CLI_SETUP_VERSION}.sh"`,
        "Cache-Control": "no-store",
        "X-Gos-Cli-Setup-Version": GOS_CLI_SETUP_VERSION,
      },
    });
  }

  const body = buildGosCliWindowsSetupCmd(origin);
  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename="GosCliSetup-v${GOS_CLI_SETUP_VERSION}.cmd"`,
      "Cache-Control": "no-store",
      "X-Gos-Cli-Setup-Version": GOS_CLI_SETUP_VERSION,
    },
  });
}
