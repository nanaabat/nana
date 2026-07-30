import { NextResponse } from "next/server";
import { env } from "@/config/env";
import { getCurrentUser, getServerAccessToken } from "@/lib/auth/session";
import { jsonError } from "@/lib/api/http-error";
import { requireGosWriteAccess } from "@/lib/gos/access";

export const runtime = "nodejs";

/**
 * GET /api/gos/cli/credentials
 * Private credentials file for GOS CLI (authenticated). Save as ~/.esi/gos-credentials.json.
 */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user?.id) {
    return jsonError(request, 401, {
      code: "unauthorized",
      message: "Sign in to authorize GOS CLI",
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
      message: "Sign in again, then retry",
    });
  }

  const origin = (env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin).replace(/\/+$/, "");
  const body = JSON.stringify(
    {
      access_token: token,
      web_origin: origin,
      updated_at: new Date().toISOString(),
    },
    null,
    2
  );

  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="gos-credentials.json"',
      "Cache-Control": "private, no-store",
    },
  });
}
