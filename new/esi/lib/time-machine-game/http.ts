import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  closePlayerSession,
  openPlayerSession,
  playerFromSessionToken,
  TM_PLAYER_COOKIE,
  type TmPlayer,
} from "@/lib/time-machine-game/player-store";

const MAX_AGE = 30 * 24 * 60 * 60;

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  };
}

export async function readPlayer(): Promise<TmPlayer | null | "unavailable"> {
  const jar = await cookies();
  return playerFromSessionToken(jar.get(TM_PLAYER_COOKIE)?.value);
}

export async function verifiedPlayer(): Promise<
  { ok: true; player: TmPlayer } | { ok: false; status: number; error: string }
> {
  const player = await readPlayer();
  if (player === "unavailable") return { ok: false, status: 503, error: "Player store is not configured." };
  if (!player) return { ok: false, status: 401, error: "Sign in to play." };
  if (!player.emailVerifiedAt) return { ok: false, status: 403, error: "Verify your email to play." };
  return { ok: true, player };
}

export function withPlayerCookie(response: NextResponse, token: string) {
  response.cookies.set(TM_PLAYER_COOKIE, token, sessionCookieOptions());
  return response;
}

export async function attachNewSession(response: NextResponse, playerId: string): Promise<NextResponse | null> {
  const token = await openPlayerSession(playerId);
  if (token === "unavailable") return null;
  return withPlayerCookie(response, token);
}

export async function clearPlayerCookie(response: NextResponse) {
  const jar = await cookies();
  await closePlayerSession(jar.get(TM_PLAYER_COOKIE)?.value);
  response.cookies.set(TM_PLAYER_COOKIE, "", { ...sessionCookieOptions(), maxAge: 0 });
  return response;
}
