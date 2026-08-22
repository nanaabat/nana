import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { checkLandingRateLimit, clientIpKey } from "@/lib/analytics/landing-security";
import { env } from "@/config/env";
import {
  lookupDesktopRefreshReuse,
  recordDesktopRefreshReuse,
} from "@/lib/echo/desktop-refresh-reuse";

function jsonSession(token: string, refreshToken: string) {
  return NextResponse.json({
    token,
    refresh_token: refreshToken,
    token_type: "Bearer",
  });
}

export async function POST(request: Request) {
  const ip = clientIpKey(request);
  if (!checkLandingRateLimit(`desktop-refresh:ip:${ip}`, 40)) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const body = (await request.json().catch(() => null)) as { refresh_token?: string } | null;
  const refreshToken = typeof body?.refresh_token === "string" ? body.refresh_token.trim() : "";
  if (!refreshToken) {
    return NextResponse.json({ error: "refresh_token is required" }, { status: 400 });
  }
  if (refreshToken.length > 4096) {
    return NextResponse.json({ error: "Invalid refresh token" }, { status: 400 });
  }

  const cached = await lookupDesktopRefreshReuse(refreshToken);
  if (cached) {
    return jsonSession(cached.token, cached.refresh_token);
  }

  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    return NextResponse.json(
      { error: "Supabase is not configured on this deployment." },
      { status: 500 },
    );
  }

  const supabase = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await supabase.auth.refreshSession({
    refresh_token: refreshToken,
  });
  if (error || !data?.session?.access_token) {
    const message = error?.message || "Could not refresh desktop auth session";
    const alreadyUsed = /already used/i.test(message);
    const providerChanged =
      /Invalid Refresh Token|Refresh Token Not Found|invalid_grant|signing method|ES256/i.test(
        message,
      );
    // Winner may still be writing the ledger; poll briefly before hard-fail.
    if (alreadyUsed) {
      for (let i = 0; i < 6; i++) {
        if (i > 0) await new Promise((r) => setTimeout(r, 80 * i));
        const raced = await lookupDesktopRefreshReuse(refreshToken);
        if (raced) return jsonSession(raced.token, raced.refresh_token);
      }
    }
    console.error("[desktop/auth/refresh] failed", message.slice(0, 200));
    const code = alreadyUsed
      ? "refresh_token_already_used"
      : providerChanged
        ? "auth_provider_changed"
        : "refresh_failed";
    return NextResponse.json(
      {
        error: "Could not refresh desktop auth session",
        code,
        ...(providerChanged
          ? {
              hint: "Auth host was updated. Open Connect once in Desk to link again.",
            }
          : {}),
      },
      { status: 401 },
    );
  }

  const nextRefresh = data.session.refresh_token || refreshToken;
  await recordDesktopRefreshReuse(refreshToken, data.session.access_token, nextRefresh);
  return jsonSession(data.session.access_token, nextRefresh);
}
