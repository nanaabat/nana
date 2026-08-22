import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { setRememberedIi1Handle } from "@/lib/auth/ii1-handle-cookie";
import { getProfileByUserId } from "@/lib/db/profiles";

/** Remember this computer's II.I handle after claim / sign-in. */
export async function POST() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const profile = await getProfileByUserId(user.id).catch(() => null);
  if (profile?.handle) {
    await setRememberedIi1Handle(profile.handle);
  }
  return NextResponse.json({ ok: true, handle: profile?.handle ?? null });
}
