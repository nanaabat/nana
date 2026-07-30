import fs from "node:fs";
import { Readable } from "node:stream";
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
import {
  GOS_CLI_WIN_EXE_FILENAME,
  remoteGosCliWinExeUrl,
  resolveGosCliWinExePath,
} from "@/lib/gos/cli-win-exe";

export const runtime = "nodejs";

function appOrigin(request: Request): string {
  const configured = env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, "");
  if (configured) return configured;
  return new URL(request.url).origin;
}

async function requireSetupUser(request: Request) {
  const user = await getCurrentUser();
  if (!user?.id) {
    return {
      error: jsonError(request, 401, {
        code: "unauthorized",
        message: "Sign in to download GOS CLI setup",
      }),
    };
  }

  const access = await requireGosWriteAccess({ userId: user.id, email: user.email });
  if (!access.ok) {
    return {
      error: jsonError(request, access.status, {
        code: access.code,
        message: access.error,
      }),
    };
  }

  const token = await getServerAccessToken();
  if (!token) {
    return {
      error: jsonError(request, 401, {
        code: "no_session",
        message: "Sign in again, then retry setup",
      }),
    };
  }

  return { user, token };
}

/**
 * GET /api/gos/cli/setup?platform=windows|unix[&format=cmd]
 * Authenticated. Windows defaults to gos.exe; pass format=cmd for legacy script.
 */
export async function GET(request: Request) {
  const gate = await requireSetupUser(request);
  if ("error" in gate && gate.error) return gate.error;
  const { token } = gate as { token: string };

  const url = new URL(request.url);
  const platform = (url.searchParams.get("platform") || "windows").toLowerCase();
  const format = (url.searchParams.get("format") || "").toLowerCase();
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

  // Windows: prefer standalone .exe
  if (format !== "cmd") {
    const remote = remoteGosCliWinExeUrl();
    if (remote) {
      return NextResponse.redirect(remote, 302);
    }

    const exePath = resolveGosCliWinExePath();
    if (exePath) {
      const nodeStream = fs.createReadStream(exePath);
      const webStream = Readable.toWeb(nodeStream) as unknown as ReadableStream;
      const stat = fs.statSync(exePath);
      return new NextResponse(webStream, {
        status: 200,
        headers: {
          "Content-Type": "application/vnd.microsoft.portable-executable",
          "Content-Disposition": `attachment; filename="${GOS_CLI_WIN_EXE_FILENAME}"`,
          "Content-Length": String(stat.size),
          "Cache-Control": "private, no-store",
          "X-Gos-Cli-Setup-Version": GOS_CLI_SETUP_VERSION,
          "X-Gos-Cli-Format": "exe",
        },
      });
    }
  }

  // Fallback: authenticated .cmd installer (embeds session for credentials write)
  const body = buildGosCliWindowsSetupCmd(origin, token);
  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename="GosCliSetup-v${GOS_CLI_SETUP_VERSION}.cmd"`,
      "Cache-Control": "private, no-store",
      "X-Gos-Cli-Setup-Version": GOS_CLI_SETUP_VERSION,
      "X-Gos-Cli-Format": "cmd",
    },
  });
}
