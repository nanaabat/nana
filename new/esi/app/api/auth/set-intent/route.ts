import { NextResponse } from "next/server";
import { parseAuthIntent, setAuthIntentCookie } from "@/lib/auth/auth-intent";

/** Persist signup vs login intent (httpOnly) before OAuth / magic link. */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const intent = parseAuthIntent(
    typeof body === "object" && body && "intent" in body
      ? String((body as { intent?: unknown }).intent)
      : null,
  );
  if (!intent) {
    return NextResponse.json({ error: "intent must be signup or login" }, { status: 400 });
  }

  await setAuthIntentCookie(intent);
  return NextResponse.json({ ok: true, intent });
}
