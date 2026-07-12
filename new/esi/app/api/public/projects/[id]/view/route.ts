import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { env } from "@/config/env";

/**
 * Records a public vault page view (no auth). Used by the web app for public/unlisted vaults.
 * Rate limiting can be added later (edge middleware / dedupe cookie).
 */
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  if (!id || !/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "Invalid project id" }, { status: 400 });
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
