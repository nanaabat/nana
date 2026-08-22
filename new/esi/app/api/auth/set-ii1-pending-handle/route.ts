import { NextResponse } from "next/server";
import { sanitizeIi1Handle } from "@/lib/auth/ii1-handle";
import {
  clearPendingIi1Handle,
  setPendingIi1Handle,
} from "@/lib/auth/ii1-handle-cookie";
import { isValidProfileHandle, normalizeProfileHandle } from "@/lib/db/profiles";

/** Store the handle to claim after II.I Sign up (OAuth / magic link). */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const raw =
    typeof body === "object" && body && "handle" in body
      ? String((body as { handle?: unknown }).handle)
      : "";
  const handle = sanitizeIi1Handle(normalizeProfileHandle(raw));
  if (!handle || !isValidProfileHandle(handle)) {
    return NextResponse.json({ error: "Choose a valid handle" }, { status: 400 });
  }

  await setPendingIi1Handle(handle);
  return NextResponse.json({ ok: true, handle });
}

export async function DELETE() {
  await clearPendingIi1Handle();
  return NextResponse.json({ ok: true });
}
