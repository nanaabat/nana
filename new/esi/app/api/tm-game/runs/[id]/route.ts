import { json } from "@/lib/time-machine-game/deliver";
import { verifiedPlayer } from "@/lib/time-machine-game/http";
import { finishRun, readRun, recordMove } from "@/lib/time-machine-game/player-store";
import type { MoveDirection } from "@/lib/time-machine-game/creation-history";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const gate = await verifiedPlayer();
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  const { id } = await params;
  const run = await readRun(id, gate.player.id);
  if (!run.ok) {
    const status = run.reason === "missing" ? 404 : 503;
    return json({ error: run.reason === "missing" ? "That run is not yours." : "Player store is not configured." }, status);
  }
  return json(run);
}

function isDirection(value: string): value is MoveDirection {
  return value === "rewind" || value === "fast-forward";
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const gate = await verifiedPlayer();
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  const { id } = await params;
  let body: { direction?: string };
  try {
    body = (await request.json()) as { direction?: string };
  } catch {
    return json({ error: "Missing move." }, 400);
  }
  if (!body.direction || !isDirection(body.direction)) return json({ error: "Missing move." }, 400);
  const recorded = await recordMove({ runId: id, playerId: gate.player.id, direction: body.direction });
  if (!recorded.ok) {
    const status = recorded.reason === "too_fast" ? 429 : recorded.reason === "missing" ? 404 : 400;
    return json({ error: recorded.reason }, status);
  }
  return json(recorded);
}

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const gate = await verifiedPlayer();
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  const { id } = await params;
  void request;
  const finished = await finishRun({ runId: id, playerId: gate.player.id });
  if (!finished.ok) {
    const status = finished.reason === "missing" ? 404 : 422;
    return json({ error: finished.reason }, status);
  }
  return json(finished);
}
