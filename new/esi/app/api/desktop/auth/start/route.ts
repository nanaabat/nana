import { NextResponse } from "next/server";
import { checkLandingRateLimit, clientIpKey } from "@/lib/analytics/landing-security";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { env } from "@/config/env";
import { normalizeDesktopExchangeKeyHash } from "@/lib/desktop/exchange-key-hash";

function normalizeOrigin(requestUrl: string): string {
  try {
    return new URL(requestUrl).origin;
  } catch {
    return env.NEXT_PUBLIC_APP_URL;
  }
}

function classifyStartInsertError(message: string): {
  code: string;
  hint: string;
} {
  const msg = String(message || "");
  if (/relation.*desktop_auth_requests|schema cache|does not exist/i.test(msg)) {
    return {
      code: "missing_table",
      hint: "Apply Supabase migrations for desktop_auth_requests on this project's database (see 20260716210000_ensure_desktop_auth_requests.sql), then retry.",
    };
  }
  if (/permission denied|42501|not authorized/i.test(msg)) {
    return {
      code: "permission",
      hint: "Grant service_role DML on public.desktop_auth_requests and confirm SUPABASE_SERVICE_ROLE_KEY matches this project.",
    };
  }
  if (/column|PGRST204|schema cache/i.test(msg)) {
    return {
      code: "schema",
      hint: "Desktop auth columns are out of date. Apply refresh-token and ensure migrations on this database.",
    };
  }
  return {
    code: "insert_failed",
    hint: "Desktop auth could not create a handoff row. Check server logs for [desktop/auth/start].",
  };
}

export async function POST(request: Request) {
  const ip = clientIpKey(request);
  if (!checkLandingRateLimit(`desktop-start:ip:${ip}`, 20)) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const body = (await request.json().catch(() => null)) as
    | { device_id?: string; exchange_key_hash?: string }
    | null;

  if (!body?.device_id || !body.exchange_key_hash) {
    return NextResponse.json(
      { error: "device_id and exchange_key_hash are required" },
      { status: 400 },
    );
  }

  const deviceId = String(body.device_id).trim().slice(0, 200);
  const exchangeKeyHash = String(body.exchange_key_hash);
  if (!deviceId || exchangeKeyHash.length < 16) {
    return NextResponse.json({ error: "Invalid device_id or exchange_key_hash" }, { status: 400 });
  }
  const effectiveExchangeKeyHash = normalizeDesktopExchangeKeyHash(exchangeKeyHash);

  const origin = normalizeOrigin(request.url);

  const supabase = createSupabaseServiceRoleClient();
  if (!supabase) {
    return NextResponse.json(
      {
        error: "Desktop auth is not configured",
        code: "not_configured",
        hint: "Set SUPABASE_SERVICE_ROLE_KEY and NEXT_PUBLIC_SUPABASE_URL on this deployment.",
      },
      { status: 503 },
    );
  }

  const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();

  const { error } = await supabase.from("desktop_auth_requests").upsert(
    {
      device_id: deviceId,
      exchange_key_hash: effectiveExchangeKeyHash,
      expires_at: expiresAt,
      status: "pending",
      user_id: null,
      user_email: null,
      user_display_name: null,
      authenticated_at: null,
      exchanged_at: null,
      supabase_access_token: null,
      supabase_refresh_token: null,
    },
    { onConflict: "exchange_key_hash" },
  );

  if (error) {
    console.error("[desktop/auth/start] insert failed", error.message, error.code);
    const classified = classifyStartInsertError(error.message);
    // Do not echo raw DB/Supabase messages to the client (ops hints only).
    return NextResponse.json(
      {
        error: "Failed to start desktop auth",
        code: classified.code,
        hint: classified.hint,
      },
      { status: 500 },
    );
  }

  const authUrl = `${origin}/desktop/connect?desktop_exchange_key_hash=${encodeURIComponent(
    effectiveExchangeKeyHash,
  )}&desktop_device_id=${encodeURIComponent(deviceId)}`;

  return NextResponse.json({
    authUrl,
    expiresAt,
    exchange_key_hash: effectiveExchangeKeyHash,
  });
}
