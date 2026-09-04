import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/db/server";
import { expireGoTrueCookieOptionSets } from "@/lib/auth/supabase-cookie-options";
import { isSupabaseConfigured } from "@/lib/auth/supabase-config";
import { withSupabaseTimeout } from "@/lib/db/supabase-timeout";

function expireSbCookies(request: NextRequest, response: NextResponse) {
  const optionSets = expireGoTrueCookieOptionSets(request.nextUrl.hostname);
  const names = new Set(
    request.cookies
      .getAll()
      .map((c) => c.name)
      .filter((name) => name.startsWith("sb-")),
  );
  for (const name of names) {
    for (const opts of optionSets) {
      response.cookies.set(name, "", opts);
    }
  }
}

export async function POST(request: NextRequest) {
  try {
    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      await withSupabaseTimeout("signOut", supabase.auth.signOut());
    }
  } catch {
    /* still expire cookies */
  }

  const response = NextResponse.json({ ok: true });
  expireSbCookies(request, response);
  return response;
}
