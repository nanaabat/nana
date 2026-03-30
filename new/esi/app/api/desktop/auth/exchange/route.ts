import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { createSupabaseServerClient } from "@/lib/db/server";
import { normalizeDesktopExchangeKeyHash } from "@/lib/desktop/exchange-key-hash";

function sha256Hex(input: string): string {
  return crypto.createHash("sha256").update(input, "utf8").digest("hex");
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as
    | { device_id?: string; exchange_key?: string }
    | null;

  if (!body?.exchange_key) {
    return NextResponse.json({ error: "exchange_key is required" }, { status: 400 });
  }

  const exchangeKey = String(body.exchange_key);
  const exchangeKeyHash = normalizeDesktopExchangeKeyHash(sha256Hex(exchangeKey));

  const supabase = await createSupabaseServerClient();

  // We expect desktop_auth_requests to have been finalized already (browser signed in).
  const { data, error } = await supabase
    .from("desktop_auth_requests")
    .select("id,status,user_id,supabase_access_token,supabase_refresh_token")
    .eq("exchange_key_hash", exchangeKeyHash)
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: "Failed to exchange desktop auth", details: error.message },
      { status: 500 }
    );
  }

  if (!data) {
    return NextResponse.json({ error: "Invalid or expired exchange key" }, { status: 401 });
  }

  if (data.status !== "authenticated") {
    return NextResponse.json(
      { error: "Auth handoff not complete yet", status: data.status },
      { status: 409 }
    );
  }

  if (!data.supabase_access_token) {
    return NextResponse.json(
      { error: "Auth finalized but token missing on server" },
      { status: 500 }
    );
  }

  const { error: updateError } = await supabase
    .from("desktop_auth_requests")
    .update({ status: "exchanged", exchanged_at: new Date().toISOString() })
    .eq("id", data.id);

  if (updateError) {
    return NextResponse.json(
      { error: "Failed to finalize desktop auth exchange", details: updateError.message },
      { status: 500 }
    );
  }

  // Desktop uses access token in `Authorization: Bearer <token>`; refresh token is stored locally
  // to renew JWTs via POST /api/desktop/auth/refresh (see route next to this file).
  return NextResponse.json({
    token: data.supabase_access_token,
    refresh_token: data.supabase_refresh_token ?? null,
    token_type: "Bearer",
    user_id: data.user_id,
  });
}

