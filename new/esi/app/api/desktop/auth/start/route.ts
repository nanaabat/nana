import { NextResponse } from "next/server";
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

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as
    | { device_id?: string; exchange_key_hash?: string }
    | null;

  if (!body?.device_id || !body.exchange_key_hash) {
    return NextResponse.json({ error: "device_id and exchange_key_hash are required" }, { status: 400 });
  }

  const deviceId = String(body.device_id);
  const exchangeKeyHash = String(body.exchange_key_hash);
  const effectiveExchangeKeyHash = normalizeDesktopExchangeKeyHash(exchangeKeyHash);

  const origin = normalizeOrigin(request.url);

  const supabase = createSupabaseServiceRoleClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Desktop auth is not configured" },
      { status: 503 }
    );
  }

  const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();

  const { error } = await supabase.from("desktop_auth_requests").insert({
    device_id: deviceId,
    exchange_key_hash: effectiveExchangeKeyHash,
    expires_at: expiresAt,
    // server default status = pending
  });

  if (error) {
    console.error("[desktop/auth/start] insert failed", error.message);
    return NextResponse.json({ error: "Failed to start desktop auth" }, { status: 500 });
  }

  // The desktop app should open this URL. Login will (optionally) carry the exchange_key_hash through to /auth/callback.
  const authUrl = `${origin}/login?desktop_exchange_key_hash=${encodeURIComponent(
    effectiveExchangeKeyHash
  )}&desktop_device_id=${encodeURIComponent(deviceId)}`;

  return NextResponse.json({
    authUrl,
    expiresAt,
    exchange_key_hash: effectiveExchangeKeyHash,
  });
}
