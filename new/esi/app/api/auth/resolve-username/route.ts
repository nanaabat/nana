import { NextResponse } from "next/server";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import {
  getProfileByHandleAny,
  isValidProfileHandle,
  normalizeProfileHandle,
} from "@/lib/db/profiles";

export const runtime = "nodejs";

type ResolveBody = {
  username?: string;
};

/**
 * Resolve an II.I username to how they should sign in.
 * Email accounts → username + password. Google accounts → username + Google.
 */
export async function POST(request: Request) {
  let body: ResolveBody;
  try {
    body = (await request.json()) as ResolveBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const username = normalizeProfileHandle(String(body.username ?? ""));
  if (!isValidProfileHandle(username)) {
    return NextResponse.json(
      { error: "Enter a valid username (3–40 characters)." },
      { status: 400 },
    );
  }

  const profile = await getProfileByHandleAny(username).catch(() => null);
  if (!profile) {
    return NextResponse.json(
      { error: "No account for that username. Sign up first." },
      { status: 404 },
    );
  }

  const admin = createSupabaseServiceRoleClient();
  if (!admin) {
    return NextResponse.json({ error: "Auth lookup unavailable" }, { status: 503 });
  }

  const { data, error } = await admin.auth.admin.getUserById(profile.user_id);
  if (error || !data.user) {
    return NextResponse.json({ error: "Could not resolve account" }, { status: 404 });
  }

  const identities = data.user.identities ?? [];
  const hasGoogle = identities.some((i) => i.provider === "google");
  const hasEmail = identities.some((i) => i.provider === "email");
  const stored = profile.signup_provider;
  const method: "google" | "email" =
    stored === "google" || (hasGoogle && !hasEmail) ? "google" : "email";

  const email = data.user.email?.trim().toLowerCase() ?? null;
  if (method === "email" && !email) {
    return NextResponse.json(
      { error: "This account has no email for password sign-in." },
      { status: 409 },
    );
  }

  return NextResponse.json({
    ok: true,
    username: profile.handle,
    method,
    email: method === "email" ? email : null,
  });
}
