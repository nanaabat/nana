import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { checkLandingRateLimit, clientIpKey } from "@/lib/analytics/landing-security";
import { env } from "@/config/env";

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
    console.error("[desktop/auth/refresh] failed", message.slice(0, 200));
    const code = /already used/i.test(message)
      ? "refresh_token_already_used"
      : "refresh_failed";
    // Opaque client error: do not echo Supabase message (may include sensitive context).
    return NextResponse.json(
      {
        error: "Could not refresh desktop auth session",
        code,
      },
      { status: 401 },
    );
  }

  return NextResponse.json({
    token: data.session.access_token,
    refresh_token: data.session.refresh_token || refreshToken,
    token_type: "Bearer",
  });
}
