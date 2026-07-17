import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createSupabaseServerClient } from "@/lib/db/server";
import { env } from "@/config/env";
import { checkLandingRateLimit, clientIpKey } from "@/lib/analytics/landing-security";
import { DESKTOP_EXCHANGE_COOKIE } from "@/lib/desktop/exchange-cookie";
import { finalizeDesktopAuthRequest } from "@/lib/desktop/finalize-desktop-auth";
import { normalizeDesktopExchangeKeyHash } from "@/lib/desktop/exchange-key-hash";
import { hasPendingDesktopExchange } from "@/lib/desktop/pending-exchange";

function normalizeOrigin(requestUrl: string): string {
  try {
    return new URL(requestUrl).origin;
  } catch {
    return env.NEXT_PUBLIC_APP_URL;
  }
}

async function cookieMatchesHash(exchangeKeyHash: string): Promise<boolean> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(DESKTOP_EXCHANGE_COOKIE)?.value ?? "";
  if (!raw) return false;
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    /* keep */
  }
  return normalizeDesktopExchangeKeyHash(decoded) === exchangeKeyHash;
}

type FinalizeInput = { exchange_key_hash?: string } | null;

export async function POST(request: Request) {
  const ip = clientIpKey(request);
  if (!checkLandingRateLimit(`desktop-finalize:ip:${ip}`, 20)) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const body = (await request.json().catch(() => null)) as FinalizeInput;
  const exchangeKeyHash = body?.exchange_key_hash
    ? normalizeDesktopExchangeKeyHash(String(body.exchange_key_hash))
    : "";
  if (!exchangeKeyHash) {
    return NextResponse.json({ error: "exchange_key_hash is required" }, { status: 400 });
  }

  if (!(await hasPendingDesktopExchange(exchangeKeyHash))) {
    return NextResponse.json({ error: "Desktop link expired or invalid" }, { status: 410 });
  }
  if (!(await cookieMatchesHash(exchangeKeyHash))) {
    return NextResponse.json(
      { error: "Confirm from the desktop link page after signing in" },
      { status: 403 },
    );
  }

  const supabase = await createSupabaseServerClient();
  const result = await finalizeDesktopAuthRequest(supabase, exchangeKeyHash);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  const cookieStore = await cookies();
  cookieStore.delete(DESKTOP_EXCHANGE_COOKIE);

  return NextResponse.json({ ok: true });
}

/** Success page only — does not finalize. Use POST after explicit confirm. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = normalizeOrigin(request.url);
  if (url.searchParams.get("done") === "1") {
    // Cursor-style success: copy + deep link so the desktop app comes to the front.
    return new Response(
      `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>All set</title>
<meta http-equiv="refresh" content="0;url=esi://auth/complete"/>
</head><body style="font-family:system-ui,sans-serif;background:#111;color:#eee;padding:2rem;max-width:28rem;margin:2rem auto;">
<h2 style="margin:0 0 0.5rem;">All set!</h2>
<p style="color:#aaa;line-height:1.5;margin:0 0 1rem;">Feel free to return to <strong>Esi Desktop</strong>.</p>
<p style="margin:0 0 1rem;"><a href="esi://auth/complete" style="color:#fff;">Open Esi Desktop</a></p>
<p style="font-size:12px;color:#666;margin:0;">${origin}</p>
<script>try{location.href="esi://auth/complete"}catch(e){};setTimeout(function(){try{window.close()}catch(e){}},1200);</script>
</body></html>`,
      { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } },
    );
  }
  const hash = url.searchParams.get("exchange_key_hash") || url.searchParams.get("desktop_exchange_key_hash");
  if (hash) {
    return NextResponse.redirect(
      `${origin}/desktop/connect?desktop_exchange_key_hash=${encodeURIComponent(hash)}`,
    );
  }
  return NextResponse.redirect(`${origin}/desktop/connect`);
}
