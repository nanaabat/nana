import { NextResponse } from "next/server";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { withSupabaseTimeout } from "@/lib/db/supabase-timeout";

/**
 * Login gate helper: does this email already have an Esi account?
 * Used by the sign-in page so new emails are told to sign up first.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const email =
    typeof body === "object" && body && "email" in body
      ? String((body as { email?: unknown }).email ?? "")
          .trim()
          .toLowerCase()
      : "";

  if (!email || !email.includes("@")) {
    return NextResponse.json({ error: "Valid email required" }, { status: 400 });
  }

  const admin = createSupabaseServiceRoleClient();
  if (!admin) {
    // Fail open on misconfig would recreate the old leak — fail closed for login checks.
    return NextResponse.json({ exists: false, configured: false });
  }

  try {
    // Prefer getUserByEmail when available (supabase-js admin).
    const authAdmin = admin.auth.admin as {
      getUserByEmail?: (email: string) => Promise<{
        data: { user: { id: string } | null };
        error: { message: string } | null;
      }>;
      listUsers: (args?: {
        page?: number;
        perPage?: number;
      }) => Promise<{
        data: { users: Array<{ id: string; email?: string | null }> };
        error: { message: string } | null;
      }>;
    };

    if (typeof authAdmin.getUserByEmail === "function") {
      const { data, error } = await withSupabaseTimeout(
        "auth.checkAccount.getUserByEmail",
        authAdmin.getUserByEmail(email),
      );
      if (error) {
        return NextResponse.json({ exists: false, configured: true });
      }
      return NextResponse.json({ exists: Boolean(data.user), configured: true });
    }

    // Fallback: page through users (small beta user base).
    let page = 1;
    const perPage = 200;
    for (;;) {
      const { data, error } = await withSupabaseTimeout(
        "auth.checkAccount.listUsers",
        authAdmin.listUsers({ page, perPage }),
      );
      if (error) {
        return NextResponse.json({ exists: false, configured: true });
      }
      const hit = data.users.some((u) => (u.email ?? "").toLowerCase() === email);
      if (hit) return NextResponse.json({ exists: true, configured: true });
      if (data.users.length < perPage) break;
      page += 1;
      if (page > 20) break;
    }

    return NextResponse.json({ exists: false, configured: true });
  } catch {
    return NextResponse.json({ exists: false, configured: true });
  }
}
