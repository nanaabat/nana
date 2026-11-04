import { clearPlayerCookie, readPlayer } from "@/lib/time-machine-game/http";
import { personalBest } from "@/lib/time-machine-game/player-store";
import { json } from "@/lib/time-machine-game/deliver";
import { NextResponse } from "next/server";
import { revealTierForTime } from "@/lib/time-machine-game/reveal";

export const dynamic = "force-dynamic";

export async function GET() {
  const player = await readPlayer();
  if (player === "unavailable") return json({ error: "Player store is not configured." }, 503);
  if (!player) return json({ player: null });
  const best = player.emailVerifiedAt ? await personalBest(player.id) : null;
  return json({
    player: {
      username: player.username,
      verified: Boolean(player.emailVerifiedAt),
      bestTimeMs: best === "unavailable" ? null : best,
      revealTier: revealTierForTime(best === "unavailable" ? null : best),
    },
  });
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  return clearPlayerCookie(response);
}
