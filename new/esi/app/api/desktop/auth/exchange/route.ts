import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { checkLandingRateLimit, clientIpKey } from "@/lib/analytics/landing-security";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import {
  desktopAuthClientError,
  evaluateDesktopExchangeClaim,
} from "@/lib/desktop/exchange-claim";
import { normalizeDesktopExchangeKeyHash } from "@/lib/desktop/exchange-key-hash";

function sha256Hex(input: string): string {
  return crypto.createHash("sha256").update(input, "utf8").digest("hex");
}

export async function POST(request: Request) {
  const ip = clientIpKey(request);
  if (!checkLandingRateLimit(`desktop-exchange:ip:${ip}`, 30)) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const body = (await request.json().catch(() => null)) as
    | { device_id?: string; exchange_key?: string }
    | null;

  if (!body?.exchange_key || !body?.device_id) {
    return NextResponse.json(
      { error: "device_id and exchange_key are required" },
      { status: 400 },
    );
  }

  const exchangeKey = String(body.exchange_key);
  const deviceId = String(body.device_id).trim().slice(0, 200);
  if (!deviceId || exchangeKey.length < 16 || exchangeKey.length > 512) {
    return NextResponse.json({ error: "Invalid or expired exchange key" }, { status: 401 });
  }
  const exchangeKeyHash = normalizeDesktopExchangeKeyHash(sha256Hex(exchangeKey));

  const supabase = createSupabaseServiceRoleClient();
  if (!supabase) {
    return NextResponse.json({ error: "Desktop auth is not configured" }, { status: 503 });
  }

  const fetchWith = (includeRefresh: boolean) =>
    supabase
      .from("desktop_auth_requests")
      .select(
        includeRefresh
          ? "id,status,user_id,device_id,expires_at,supabase_access_token,supabase_refresh_token"
          : "id,status,user_id,device_id,expires_at,supabase_access_token",
      )
      .eq("exchange_key_hash", exchangeKeyHash)
      .maybeSingle();

  let { data, error } = await fetchWith(true);
  const errorMessage = String(error?.message || "");
  const missingRefreshColumn =
    Boolean(errorMessage) &&
    /supabase_refresh_token/i.test(errorMessage) &&
    /(column|schema cache|does not exist|relation)/i.test(errorMessage);
  if (missingRefreshColumn) {
    ({ data, error } = await fetchWith(false));
  }

  if (error) {
    console.error("[desktop/auth/exchange] select failed", error.message);
    return NextResponse.json({ error: "Failed to exchange desktop auth" }, { status: 500 });
  }

  const row = (data as
    | {
        id: string;
        status: string;
        user_id: string | null;
        device_id: string | null;
        expires_at?: string | null;
        supabase_access_token: string | null;
        supabase_refresh_token?: string | null;
      }
    | null);

  const decision = evaluateDesktopExchangeClaim(row, deviceId);
  if (!decision.ok) {
    if (decision.markExpired && row?.id) {
      void supabase
        .from("desktop_auth_requests")
        .update({
          status: "expired",
          supabase_access_token: null,
          supabase_refresh_token: null,
        })
        .eq("id", row.id)
        .then(({ error: clearErr }) => {
          if (clearErr) {
            console.error("[desktop/auth/exchange] expire clear failed", clearErr.message);
          }
        });
    }
    const { status, body: errBody } = desktopAuthClientError(
      decision.status,
      decision.error,
      decision.status === 409 ? { status: row?.status } : undefined,
    );
    return NextResponse.json(errBody, { status });
  }

  const accessToken = row!.supabase_access_token!;
  const refreshToken = row!.supabase_refresh_token ?? null;

  const updateOnce = (clearRefresh: boolean) =>
    supabase
      .from("desktop_auth_requests")
      .update(
        clearRefresh
          ? {
              status: "exchanged",
              exchanged_at: new Date().toISOString(),
              supabase_access_token: null,
              supabase_refresh_token: null,
            }
          : {
              status: "exchanged",
              exchanged_at: new Date().toISOString(),
              supabase_access_token: null,
            },
      )
      .eq("id", row!.id)
      .eq("status", "authenticated")
      .eq("device_id", deviceId)
      .gt("expires_at", new Date().toISOString())
      .select("id");

  let { data: claimed, error: updateError } = await updateOnce(true);
  const updateErrorMessage = String(updateError?.message || "");
  const updateMissingRefreshColumn =
    Boolean(updateErrorMessage) &&
    /supabase_refresh_token/i.test(updateErrorMessage) &&
    /(column|schema cache|does not exist|relation)/i.test(updateErrorMessage);
  if (updateMissingRefreshColumn) {
    ({ data: claimed, error: updateError } = await updateOnce(false));
  }

  if (updateError) {
    console.error("[desktop/auth/exchange] update failed", updateError.message);
    return NextResponse.json(
      { error: "Failed to finalize desktop auth exchange" },
      { status: 500 },
    );
  }

  if (!claimed || (Array.isArray(claimed) && claimed.length === 0)) {
    return NextResponse.json({ error: "Invalid or expired exchange key" }, { status: 401 });
  }

  return NextResponse.json({
    token: accessToken,
    refresh_token: refreshToken,
    token_type: "Bearer",
    user_id: row!.user_id,
  });
}
