import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/db/server";
import { env } from "@/config/env";

function normalizeOrigin(requestUrl: string): string {
  try {
    return new URL(requestUrl).origin;
  } catch {
    return env.NEXT_PUBLIC_APP_URL;
  }
}

type FinalizeInput =
  | { exchange_key_hash?: string }
  | null;

async function finalize(exchangeKeyHash: string) {
  const supabase = await createSupabaseServerClient();

  const user = await supabase.auth.getUser();
  const sessionRes = await supabase.auth.getSession();
  const session = sessionRes.data?.session ?? null;

  const userId = user.data.user?.id ?? null;
  if (!userId || !user.data.user) {
    return { ok: false as const, status: 401, error: "Unauthorized (missing user session)" };
  }

  const displayName =
    (user.data.user.user_metadata as Record<string, unknown> | undefined)?.name ??
    (user.data.user.user_metadata as Record<string, unknown> | undefined)?.full_name ??
    user.data.user.email ??
    null;

  const token = session?.access_token ?? null;

  const { error } = await supabase
    .from("desktop_auth_requests")
    .update({
      user_id: userId,
      user_email: user.data.user.email ?? null,
      user_display_name: displayName,
      status: "authenticated",
      authenticated_at: new Date().toISOString(),
      // Expected to be present (added by our desktop-table restore migration).
      supabase_access_token: token,
    })
    .eq("exchange_key_hash", exchangeKeyHash)
    .eq("status", "pending");

  if (error) {
    return { ok: false as const, status: 500, error: error.message };
  }

  return { ok: true as const, status: 200 };
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as FinalizeInput;
  const exchangeKeyHash = body?.exchange_key_hash ? String(body.exchange_key_hash) : "";
  if (!exchangeKeyHash) {
    return NextResponse.json({ error: "exchange_key_hash is required" }, { status: 400 });
  }

  const result = await finalize(exchangeKeyHash);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({ ok: true });
}

// Convenience for OAuth redirect flows: allow browser redirect to call `GET` on the same endpoint.
export async function GET(request: Request) {
  const url = new URL(request.url);
  const exchangeKeyHash = url.searchParams.get("exchange_key_hash") ?? "";
  if (!exchangeKeyHash) {
    return new Response("Missing exchange_key_hash", { status: 400 });
  }

  const result = await finalize(exchangeKeyHash);
  const origin = normalizeOrigin(request.url);

  if (!result.ok) {
    return new Response(`Desktop auth finalize failed: ${result.error}`, { status: result.status });
  }

  return new Response(
    `<html><body><h3>Sign-in complete.</h3><p>You can close this window and return to the desktop app.</p><script>setTimeout(()=>{try{window.close()}catch(e){}}, 500);</script><p>${origin}</p></body></html>`,
    { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } }
  );
}

