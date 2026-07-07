import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { env } from "@/config/env";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { refresh_token?: string } | null;
  const refreshToken = typeof body?.refresh_token === "string" ? body.refresh_token.trim() : "";
  if (!refreshToken) {
    return NextResponse.json({ error: "refresh_token is required" }, { status: 400 });
  }

  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    return NextResponse.json(
      { error: "Supabase is not configured on this deployment." },
      { status: 500 }
    );
  }

  const supabase = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await supabase.auth.refreshSession({
    refresh_token: refreshToken,
  });
  if (error || !data?.session?.access_token) {
    return NextResponse.json(
      { error: error?.message || "Could not refresh desktop auth session" },
      { status: 401 }
    );
  }

  return NextResponse.json({
    token: data.session.access_token,
    refresh_token: data.session.refresh_token || refreshToken,
    token_type: "Bearer",
  });
}

