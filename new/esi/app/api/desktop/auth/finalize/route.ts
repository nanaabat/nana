import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/db/server";
import { env } from "@/config/env";
import { finalizeDesktopAuthRequest } from "@/lib/desktop/finalize-desktop-auth";

function normalizeOrigin(requestUrl: string): string {
  try {
    return new URL(requestUrl).origin;
  } catch {
    return env.NEXT_PUBLIC_APP_URL;
  }
}

type FinalizeInput = { exchange_key_hash?: string } | null;

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as FinalizeInput;
  const exchangeKeyHash = body?.exchange_key_hash ? String(body.exchange_key_hash) : "";
  if (!exchangeKeyHash) {
    return NextResponse.json({ error: "exchange_key_hash is required" }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const result = await finalizeDesktopAuthRequest(supabase, exchangeKeyHash);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({ ok: true });
}

/** Convenience for OAuth redirect flows: browser redirect to call finalize with GET. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const exchangeKeyHash = url.searchParams.get("exchange_key_hash") ?? "";
  if (!exchangeKeyHash) {
    return new Response("Missing exchange_key_hash", { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const result = await finalizeDesktopAuthRequest(supabase, exchangeKeyHash);
  const origin = normalizeOrigin(request.url);

  if (!result.ok) {
    return new Response(`Desktop auth finalize failed: ${result.error}`, { status: result.status });
  }

  return new Response(
    `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>Esi Desktop — connected</title></head><body style="font-family:system-ui,sans-serif;background:#111;color:#eee;padding:2rem;max-width:28rem;margin:2rem auto;">
<h2 style="margin:0 0 0.5rem;">You’re connected</h2>
<p style="color:#aaa;line-height:1.5;margin:0 0 1rem;">You can close this tab and return to <strong>Esi Desktop</strong>.</p>
<p style="font-size:12px;color:#666;margin:0;">${origin}</p>
<script>setTimeout(function(){try{window.close()}catch(e){}},800);</script>
</body></html>`,
    { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } }
  );
}
