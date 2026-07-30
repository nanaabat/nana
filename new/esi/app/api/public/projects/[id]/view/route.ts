import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { env } from "@/config/env";
import { checkLandingRateLimit, clientIpKey } from "@/lib/analytics/landing-security";

/**
 * Records a public vault page view (no auth). Used by the web app for public/unlisted vaults.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  if (!id || !/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "Invalid project id" }, { status: 400 });
  }

  const ip = clientIpKey(request);
  if (!checkLandingRateLimit(`public-project-view:ip:${ip}`, 60)) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }
  if (!checkLandingRateLimit(`public-project-view:id:${id}:${ip}`, 20)) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    return NextResponse.json({ error: "Server misconfigured" }, { status: 503 });
  }

  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { error } = await supabase.rpc("increment_project_public_views", { pid: id });
  if (error) {
    console.error("[public/projects/view] rpc failed", error.message);
    return NextResponse.json({ error: "Unable to record view" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
