import { NextResponse } from "next/server";
import { attachNewSession } from "@/lib/time-machine-game/http";
import { consumeEmailToken } from "@/lib/time-machine-game/player-store";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token")?.trim() ?? "";
  const welcome = new URL("/time-travel/play/welcome", request.url);
  if (!token) {
    welcome.searchParams.set("error", "invalid");
    return NextResponse.redirect(welcome);
  }
  const consumed = await consumeEmailToken(token);
  if (!consumed.ok) {
    welcome.searchParams.set("error", consumed.reason === "unavailable" ? "unavailable" : "invalid");
    return NextResponse.redirect(welcome);
  }
  const response = NextResponse.redirect(welcome);
  const withCookie = await attachNewSession(response, consumed.player.id);
  if (!withCookie) {
    welcome.searchParams.set("error", "unavailable");
    return NextResponse.redirect(welcome);
  }
  return withCookie;
}
