import { randomBytes } from "node:crypto";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { buildClickBoard, weekStartUtc, type ClickBoardPayload, type RecentClickScore, type StoredClickScore } from "@/lib/doud-click/board";
import { hashClickToken } from "@/lib/doud-click/http";
import {
  CLAIM_WINDOW_MS,
  PLAY_WINDOW_MS,
  auditMatch,
  matchOutcome,
  minimumMatchMs,
  CLOCK_GRACE_MS,
  type ClickOutcome,
} from "@/lib/doud-click/rules";

const SESSION_LIMIT = 8;
const SESSION_WINDOW_MS = 10 * 60 * 1000;
const SCORE_LIMIT = 12;
const SCORE_WINDOW_MS = 60 * 60 * 1000;

export type ClickPlayer = { id: string; username: string };

export type ClickResult = {
  youPoints: number;
  doudPoints: number;
  youRounds: number;
  doudRounds: number;
  roundsPlayed: number;
  outcome: ClickOutcome;
};

type Fail = { ok: false; reason: "unavailable" | "rate" | "invalid" | "expired" | "clock" | "rejected" | "taken" };

function admin() {
  return createSupabaseServiceRoleClient();
}

function newToken(): string {
  return randomBytes(32).toString("base64url");
}

function newSeed(): number {
  const seed = randomBytes(4).readUInt32BE(0);
  return seed || 1;
}

type DbError = { code?: string; message?: string };

function unavailable(error: DbError | null | undefined, label: string): boolean {
  if (!error) return false;
  console.error(`[doud-click] ${label}`, error.code ?? "none");
  return true;
}

function usernameTaken(error: DbError): boolean {
  return error.code === "23505";
}

export async function playerFromDeviceToken(token: string | null): Promise<ClickPlayer | null | "unavailable"> {
  if (!token) return null;
  const db = admin();
  if (!db) return "unavailable";
  const { data, error } = await db
    .from("doud_click_devices")
    .select("expires_at, player:doud_click_players(id, username)")
    .eq("token_hash", hashClickToken(token))
    .maybeSingle();
  if (error) {
    unavailable(error, "device");
    return "unavailable";
  }
  if (!data) return null;
  if (Date.parse(data.expires_at) < Date.now()) return null;
  const player = data.player as { id?: string; username?: string } | { id?: string; username?: string }[] | null;
  const row = Array.isArray(player) ? player[0] : player;
  if (!row?.id || !row.username) return null;
  return { id: row.id, username: row.username };
}

export async function openClickAccount(input: {
  username: string;
  deviceToken: string | null;
  ipHash: string;
}): Promise<
  | { ok: true; player: ClickPlayer; deviceToken: string | null }
  | { ok: false; reason: "device"; player: ClickPlayer }
  | Fail
> {
  const db = admin();
  if (!db) return { ok: false, reason: "unavailable" };
  const existing = await playerFromDeviceToken(input.deviceToken);
  if (existing === "unavailable") return { ok: false, reason: "unavailable" };
  if (existing) {
    if (existing.username !== input.username) return { ok: false, reason: "device", player: existing };
    return { ok: true, player: existing, deviceToken: null };
  }

  const since = new Date(Date.now() - SCORE_WINDOW_MS).toISOString();
  const recent = await db
    .from("doud_click_devices")
    .select("id", { count: "exact", head: true })
    .eq("ip_hash", input.ipHash)
    .gte("created_at", since);
  if (recent.error) {
    unavailable(recent.error, "device-rate");
    return { ok: false, reason: "unavailable" };
  }
  if ((recent.count ?? 0) >= SESSION_LIMIT) return { ok: false, reason: "rate" };

  const named = await db.from("doud_click_players").select("id").eq("username", input.username).maybeSingle();
  if (named.error) {
    unavailable(named.error, "name");
    return { ok: false, reason: "unavailable" };
  }
  if (named.data) return { ok: false, reason: "taken" };

  const created = await db
    .from("doud_click_players")
    .insert({ username: input.username })
    .select("id, username")
    .single();
  if (created.error || !created.data) {
    if (created.error && usernameTaken(created.error)) return { ok: false, reason: "taken" };
    unavailable(created.error, "create");
    return { ok: false, reason: "unavailable" };
  }

  const deviceToken = newToken();
  const device = await db.from("doud_click_devices").insert({
    player_id: created.data.id,
    token_hash: hashClickToken(deviceToken),
    ip_hash: input.ipHash,
    expires_at: new Date(Date.now() + 180 * 24 * 60 * 60 * 1000).toISOString(),
  });
  if (device.error) {
    unavailable(device.error, "bind");
    await db.from("doud_click_players").delete().eq("id", created.data.id);
    return { ok: false, reason: "unavailable" };
  }
  return { ok: true, player: { id: created.data.id, username: created.data.username }, deviceToken };
}

async function countSince(table: "doud_click_games" | "doud_click_scores", column: string, value: string, sinceMs: number) {
  const db = admin();
  if (!db) return "unavailable" as const;
  const { count, error } = await db
    .from(table)
    .select("id", { count: "exact", head: true })
    .eq(column, value)
    .gte("created_at", new Date(Date.now() - sinceMs).toISOString());
  if (error) {
    unavailable(error, "count");
    return "unavailable" as const;
  }
  return count ?? 0;
}

export async function openClickGame(ipHash: string): Promise<
  { ok: true; token: string; seed: number } | Fail
> {
  const db = admin();
  if (!db) return { ok: false, reason: "unavailable" };
  const recent = await countSince("doud_click_games", "ip_hash", ipHash, SESSION_WINDOW_MS);
  if (recent === "unavailable") return { ok: false, reason: "unavailable" };
  if (recent >= SESSION_LIMIT) return { ok: false, reason: "rate" };

  const token = newToken();
  const seed = newSeed();
  const now = Date.now();
  const inserted = await db.from("doud_click_games").insert({
    token_hash: hashClickToken(token),
    seed: String(seed),
    ip_hash: ipHash,
    expires_at: new Date(now + PLAY_WINDOW_MS).toISOString(),
  });
  if (inserted.error) {
    unavailable(inserted.error, "game");
    return { ok: false, reason: "unavailable" };
  }
  return { ok: true, token, seed };
}

type GameRow = {
  id: string;
  seed: string;
  status: string;
  created_at: string;
  expires_at: string;
  claim_until: string | null;
  player_id: string | null;
  you_points: number | null;
  doud_points: number | null;
  you_rounds: number | null;
  doud_rounds: number | null;
  rounds_played: number | null;
};

function resultFromRow(row: GameRow): ClickResult | null {
  if (
    row.status !== "verified" ||
    row.you_points == null ||
    row.doud_points == null ||
    row.you_rounds == null ||
    row.doud_rounds == null ||
    row.rounds_played == null
  ) {
    return null;
  }
  return {
    youPoints: row.you_points,
    doudPoints: row.doud_points,
    youRounds: row.you_rounds,
    doudRounds: row.doud_rounds,
    roundsPlayed: row.rounds_played,
    outcome: matchOutcome(row.you_rounds, row.doud_rounds),
  };
}

async function gameByToken(token: string): Promise<GameRow | null | "unavailable"> {
  const db = admin();
  if (!db) return "unavailable";
  const { data, error } = await db
    .from("doud_click_games")
    .select(
      "id, seed, status, created_at, expires_at, claim_until, player_id, you_points, doud_points, you_rounds, doud_rounds, rounds_played",
    )
    .eq("token_hash", hashClickToken(token))
    .maybeSingle();
  if (error) {
    unavailable(error, "load-game");
    return "unavailable";
  }
  return (data as GameRow | null) ?? null;
}

async function insertScore(game: GameRow, playerId: string, result: ClickResult): Promise<"ok" | "unavailable"> {
  const db = admin();
  if (!db) return "unavailable";
  const saved = await db.from("doud_click_scores").insert({
    game_id: game.id,
    player_id: playerId,
    points: result.youPoints,
    doud_points: result.doudPoints,
    you_rounds: result.youRounds,
    doud_rounds: result.doudRounds,
    rounds_played: result.roundsPlayed,
  });
  if (saved.error) {
    if (saved.error.code === "23505") return "ok";
    unavailable(saved.error, "score");
    return "unavailable";
  }
  if (game.player_id !== playerId) {
    await db.from("doud_click_games").update({ player_id: playerId }).eq("id", game.id);
  }
  return "ok";
}

export async function submitClickGame(input: {
  token: string;
  clicks: unknown;
  player: ClickPlayer | null;
}): Promise<{ ok: true; result: ClickResult; saved: boolean } | Fail> {
  const db = admin();
  if (!db) return { ok: false, reason: "unavailable" };
  const game = await gameByToken(input.token);
  if (game === "unavailable") return { ok: false, reason: "unavailable" };
  if (!game) return { ok: false, reason: "invalid" };
  const existing = resultFromRow(game);
  if (game.status === "rejected") return { ok: false, reason: "rejected" };
  if (existing) {
    let saved = false;
    if (input.player) {
      const wrote = await insertScore(game, input.player.id, existing);
      if (wrote === "unavailable") return { ok: false, reason: "unavailable" };
      saved = true;
    }
    return { ok: true, result: existing, saved };
  }
  if (game.status !== "open") return { ok: false, reason: "invalid" };
  if (Date.parse(game.expires_at) < Date.now()) return { ok: false, reason: "expired" };

  const seed = Number(game.seed);
  const audited = auditMatch(seed, input.clicks);
  if (!audited.ok) {
    await db
      .from("doud_click_games")
      .update({ status: "rejected", submitted_at: new Date().toISOString() })
      .eq("id", game.id)
      .eq("status", "open");
    return { ok: false, reason: "rejected" };
  }

  const createdMs = Date.parse(game.created_at);
  const elapsed = Date.now() - createdMs;
  if (!Number.isFinite(createdMs) || elapsed + CLOCK_GRACE_MS < minimumMatchMs(audited.roundsPlayed)) {
    return { ok: false, reason: "clock" };
  }

  if (input.player) {
    const recent = await countSince("doud_click_scores", "player_id", input.player.id, SCORE_WINDOW_MS);
    if (recent === "unavailable") return { ok: false, reason: "unavailable" };
    if (recent >= SCORE_LIMIT) return { ok: false, reason: "rate" };
  }

  const now = new Date();
  const claimUntil = new Date(now.getTime() + CLAIM_WINDOW_MS).toISOString();
  const updated = await db
    .from("doud_click_games")
    .update({
      status: "verified",
      submitted_at: now.toISOString(),
      claim_until: claimUntil,
      player_id: input.player?.id ?? null,
      you_points: audited.youPoints,
      doud_points: audited.doudPoints,
      you_rounds: audited.youRounds,
      doud_rounds: audited.doudRounds,
      rounds_played: audited.roundsPlayed,
    })
    .eq("id", game.id)
    .eq("status", "open")
    .select("id");
  if (updated.error) {
    unavailable(updated.error, "verify");
    return { ok: false, reason: "unavailable" };
  }
  if (!updated.data?.length) {
    const again = await gameByToken(input.token);
    if (again && again !== "unavailable") {
      const raced = resultFromRow(again);
      if (raced) return { ok: true, result: raced, saved: again.player_id != null };
    }
    return { ok: false, reason: "invalid" };
  }

  const result: ClickResult = {
    youPoints: audited.youPoints,
    doudPoints: audited.doudPoints,
    youRounds: audited.youRounds,
    doudRounds: audited.doudRounds,
    roundsPlayed: audited.roundsPlayed,
    outcome: audited.outcome,
  };
  if (!input.player) return { ok: true, result, saved: false };
  const wrote = await insertScore({ ...game, player_id: input.player.id }, input.player.id, result);
  if (wrote === "unavailable") return { ok: false, reason: "unavailable" };
  return { ok: true, result, saved: true };
}

export async function claimClickGame(token: string, player: ClickPlayer): Promise<
  { ok: true; result: ClickResult } | Fail
> {
  const game = await gameByToken(token);
  if (game === "unavailable") return { ok: false, reason: "unavailable" };
  if (!game) return { ok: false, reason: "invalid" };
  const result = resultFromRow(game);
  if (!result) return { ok: false, reason: game.status === "rejected" ? "rejected" : "invalid" };
  if (game.player_id && game.player_id !== player.id) return { ok: false, reason: "invalid" };
  if (!game.player_id && game.claim_until && Date.parse(game.claim_until) < Date.now()) {
    return { ok: false, reason: "expired" };
  }
  const wrote = await insertScore(game, player.id, result);
  if (wrote === "unavailable") return { ok: false, reason: "unavailable" };
  return { ok: true, result };
}

function usernameOf(player: { username?: string } | { username?: string }[] | null): string | null {
  const row = Array.isArray(player) ? player[0] : player;
  return row?.username ?? null;
}

export async function clickSummary(playerId: string): Promise<
  { ok: true; best: number | null; recent: RecentClickScore[] } | { ok: false; reason: "unavailable" }
> {
  const db = admin();
  if (!db) return { ok: false, reason: "unavailable" };
  const best = await db
    .from("doud_click_scores")
    .select("points")
    .eq("player_id", playerId)
    .order("points", { ascending: false })
    .limit(1);
  if (best.error) {
    unavailable(best.error, "best");
    return { ok: false, reason: "unavailable" };
  }
  const recent = await db
    .from("doud_click_scores")
    .select("points, you_rounds, doud_rounds")
    .eq("player_id", playerId)
    .order("created_at", { ascending: false })
    .limit(8);
  if (recent.error) {
    unavailable(recent.error, "recent");
    return { ok: false, reason: "unavailable" };
  }
  return {
    ok: true,
    best: best.data?.[0]?.points ?? null,
    recent: (recent.data ?? []).map((row) => ({
      points: row.points,
      outcome: matchOutcome(row.you_rounds, row.doud_rounds),
    })),
  };
}

export async function clickBoard(span: "all" | "week", you: string | null): Promise<
  { ok: true; board: ClickBoardPayload } | { ok: false; reason: "unavailable" }
> {
  const db = admin();
  if (!db) return { ok: false, reason: "unavailable" };
  const since = span === "week" ? weekStartUtc(new Date()) : null;
  const scores: StoredClickScore[] = [];
  const page = 1000;
  for (let from = 0; from < 5000; from += page) {
    let query = db
      .from("doud_click_scores")
      .select("points, created_at, player:doud_click_players(username)")
      .order("created_at", { ascending: false })
      .range(from, from + page - 1);
    if (since) query = query.gte("created_at", since);
    const { data, error } = await query;
    if (error) {
      unavailable(error, "board");
      return { ok: false, reason: "unavailable" };
    }
    for (const row of data ?? []) {
      const username = usernameOf(row.player as { username?: string } | { username?: string }[] | null);
      if (!username || typeof row.points !== "number") continue;
      scores.push({ username, points: row.points, atMs: Date.parse(row.created_at) });
    }
    if (!data || data.length < page) break;
  }
  return { ok: true, board: buildClickBoard(scores, you) };
}
