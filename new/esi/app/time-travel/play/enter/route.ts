import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { attachNewSession } from "@/lib/time-machine-game/http";
import { ensureVerifiedPlayerForEmail } from "@/lib/time-machine-game/player-store";
import { verifiedAccountEmail } from "@/lib/time-machine-game/verified-account-email";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const play = new URL("/time-travel/play", request.url);
  const user = await getCurrentUser();
  const email = verifiedAccountEmail(user);
  if (!user || !email) {
    play.searchParams.set("error", "verify");
    return NextResponse.redirect(play);
  }

  const player = await ensureVerifiedPlayerForEmail(email, user.id);
  if (!player.ok) {
    play.searchParams.set("error", "unavailable");
    return NextResponse.redirect(play);
  }

  const challenges = new URL("/time-travel/play/challenges", request.url);
  const response = NextResponse.redirect(challenges);
  const withCookie = await attachNewSession(response, player.player.id);
  if (!withCookie) {
    play.searchParams.set("error", "unavailable");
    return NextResponse.redirect(play);
  }
  return withCookie;
}
