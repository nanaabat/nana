import { NextResponse } from "next/server";
import { clearRememberedIi1Handle } from "@/lib/auth/ii1-handle-cookie";

/** "Not you?" on II.I welcome-back. */
export async function POST() {
  await clearRememberedIi1Handle();
  return NextResponse.json({ ok: true });
}
