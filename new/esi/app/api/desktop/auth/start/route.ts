import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/db/server";
import crypto from "node:crypto";
import { env } from "@/config/env";

function normalizeOrigin(requestUrl: string): string {
  try {
    return new URL(requestUrl).origin;
  } catch {
    return env.NEXT_PUBLIC_APP_URL;
  }
}

function sha256Hex(input: string): string {
  return crypto.createHash("sha256").update(input, "utf8").digest("hex");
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

  // Best-effort sanity: if a client accidentally sends a raw key, we can hash it and still work.
  // (If they already send a hash, hashing will change it, so we do not auto-detect beyond length.)
  const effectiveExchangeKeyHash =
    exchangeKeyHash.length === 64 && /^[a-f0-9]{64}$/i.test(exchangeKeyHash)
      ? exchangeKeyHash.toLowerCase()
      : sha256Hex(exchangeKeyHash);

  const origin = normalizeOrigin(request.url);

  const supabase = await createSupabaseServerClient();
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();

  const { error } = await supabase.from("desktop_auth_requests").insert({
    device_id: deviceId,
    exchange_key_hash: effectiveExchangeKeyHash,
    expires_at: expiresAt,
    // server default status = pending
  });

  if (error) {
    return NextResponse.json(
      { error: "Failed to start desktop auth", details: error.message },
      { status: 500 }
    );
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

