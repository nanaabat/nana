/**
 * Supabase Auth callback. Handles magic link and OAuth redirects.
 * Supabase redirects here after sign-in; we exchange code for session and redirect to dashboard.
 * See docs/esi-begin-and-beta-auth-plan.md.
 */

import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/db/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/dashboard";

  if (code) {
    try {
      const supabase = await createSupabaseServerClient();
      const { error } = await supabase.auth.exchangeCodeForSession(code);

      if (!error) {
        return NextResponse.redirect(`${origin}${next}`);
      }
    } catch {
      // Supabase not configured or exchange failed
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth`);
}
