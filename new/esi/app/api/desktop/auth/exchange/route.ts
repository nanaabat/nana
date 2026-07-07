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
  const fetchWith = (includeRefresh: boolean) =>
    supabase
      .from("desktop_auth_requests")
      .select(
        includeRefresh
          ? "id,status,user_id,supabase_access_token,supabase_refresh_token"
          : "id,status,user_id,supabase_access_token"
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
    return NextResponse.json(
      { error: "Failed to exchange desktop auth", details: error.message },
      { status: 500 }
    );
  }

  const row = (data as
    | {
        id: string;
        status: string;
        user_id: string | null;
        supabase_access_token: string | null;
        supabase_refresh_token?: string | null;
      }
    | null);

  if (!row) {
    return NextResponse.json({ error: "Invalid or expired exchange key" }, { status: 401 });
  }

  if (row.status !== "authenticated") {
    return NextResponse.json(
      { error: "Auth handoff not complete yet", status: row.status },
      { status: 409 }
    );
  }

  if (!row.supabase_access_token) {
    return NextResponse.json(
      { error: "Auth finalized but token missing on server" },
      { status: 500 }
    );
  }

  const { error: updateError } = await supabase
    .from("desktop_auth_requests")
    .update({ status: "exchanged", exchanged_at: new Date().toISOString() })
    .eq("id", row.id);

  if (updateError) {
    return NextResponse.json(
      { error: "Failed to finalize desktop auth exchange", details: updateError.message },
      { status: 500 }
    );
  }

  // Desktop uses access token in `Authorization: Bearer <token>`; refresh token is stored locally
  // to renew JWTs via POST /api/desktop/auth/refresh (see route next to this file).
  return NextResponse.json({
    token: row.supabase_access_token,
    refresh_token: row.supabase_refresh_token ?? null,
    token_type: "Bearer",
    user_id: row.user_id,
  });
}

