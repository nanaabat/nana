import { COMPETITIVE_CHALLENGE } from "@/lib/time-machine-game/challenges";
import { json } from "@/lib/time-machine-game/deliver";
import { verifiedPlayer } from "@/lib/time-machine-game/http";
import { leaderboard, listOpponents, startRun, type GameMode } from "@/lib/time-machine-game/player-store";

export const dynamic = "force-dynamic";

const MODES = new Set<GameMode>(["beat-doud", "beat-player", "record"]);

export async function GET() {
  const board = await leaderboard();
  if (board === "unavailable") return json({ error: "Player store is not configured." }, 503);
  const opponents = await listOpponents();
  if (opponents === "unavailable") return json({ error: "Player store is not configured." }, 503);
  return json({
    benchmarkMs: COMPETITIVE_CHALLENGE.benchmarkMs,
    challengeId: COMPETITIVE_CHALLENGE.id,
    challengeVersion: COMPETITIVE_CHALLENGE.version,
    leaderboard: board,
    opponents: opponents.map(({ id, username, bestTimeMs, revealTier }) => ({
      id,
      username,
      bestTimeMs,
      revealTier,
    })),
  });
}

export async function POST(request: Request) {
  const gate = await verifiedPlayer();
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  let body: { mode?: string; opponentId?: string };
  try {
    body = (await request.json()) as { mode?: string; opponentId?: string };
  } catch {
    return json({ error: "Choose a challenge." }, 400);
  }
  if (!body.mode || !MODES.has(body.mode as GameMode)) return json({ error: "Choose a challenge." }, 400);
  const mode = body.mode as GameMode;
  const started = await startRun({
    playerId: gate.player.id,
    mode,
    opponentId: body.opponentId,
  });
  if (!started.ok) {
    if (started.reason === "opponent") return json({ error: "That player has no verified record." }, 404);
    if (started.reason === "self") return json({ error: "Pick another player." }, 400);
    return json({ error: "Player store is not configured." }, 503);
  }
  return json({
    runId: started.runId,
    startedAt: new Date(started.startedAtMs).toISOString(),
    index: COMPETITIVE_CHALLENGE.startIndex,
    benchmarkMs: COMPETITIVE_CHALLENGE.benchmarkMs,
    opponent: started.opponent,
    forms: COMPETITIVE_CHALLENGE.nodes.map((node) => node.form),
    stamps: COMPETITIVE_CHALLENGE.nodes.map((node) => node.stamp),
  });
}
