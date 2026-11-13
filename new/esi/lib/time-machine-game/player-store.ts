import { createHash, randomBytes } from "node:crypto";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { COMPETITIVE_CHALLENGE } from "@/lib/time-machine-game/challenges";
import {
  applyDirection,
  replayDirections,
  type MoveDirection,
} from "@/lib/time-machine-game/creation-history";
import { revealTierForTime } from "@/lib/time-machine-game/reveal";
import { validateCompetitiveResult } from "@/lib/time-machine-game/validate-result";
import { playerClaimPlan } from "@/lib/time-machine-game/player-claim";
import { playerUsernameCandidates, rankPlayers, type RankedPlayer } from "@/lib/time-machine-game/username";

export const TM_PLAYER_COOKIE = "tm_player";
const EMAIL_TOKEN_MS = 45 * 60 * 1000;
const SESSION_MS = 30 * 24 * 60 * 60 * 1000;

export type TmPlayer = {
  id: string;
  username: string;
  emailVerifiedAt: string | null;
  userId: string | null;
};

const PLAYER_COLUMNS = "id, username, email, email_verified_at, user_id";

export type GameMode = "beat-doud" | "beat-player" | "record";

type DbError = { message?: string; details?: string; code?: string };

function admin() {
  return createSupabaseServiceRoleClient();
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function newToken(): string {
  return randomBytes(32).toString("base64url");
}

function uniqueTarget(error: DbError): "username" | "email" | "other" {
  const text = `${error.message ?? ""} ${error.details ?? ""}`.toLowerCase();
  if (text.includes("username")) return "username";
  if (text.includes("email") || text.includes("user_id")) return "email";
  return "other";
}

function mapPlayer(row: {
  id: string;
  username: string;
  email_verified_at: string | null;
  user_id?: string | null;
}): TmPlayer {
  return {
    id: row.id,
    username: row.username,
    emailVerifiedAt: row.email_verified_at,
    userId: row.user_id ?? null,
  };
}

export async function createPlayer(input: {
  username: string;
  email: string;
  userId?: string | null;
}): Promise<{ ok: true; player: TmPlayer } | { ok: false; reason: "unavailable" | "username" | "email" }> {
  const db = admin();
  if (!db) return { ok: false, reason: "unavailable" };
  const { data, error } = await db
    .from("tm_players")
    .insert({
      username: input.username,
      email: input.email,
      ...(input.userId ? { user_id: input.userId } : {}),
    })
    .select(PLAYER_COLUMNS)
    .single();
  if (error || !data) {
    const target = uniqueTarget(error ?? {});
    if (target === "username" || target === "email") return { ok: false, reason: target };
    console.error("[tm-players] create", error?.code ?? "none");
    return { ok: false, reason: "unavailable" };
  }
  return { ok: true, player: mapPlayer(data) };
}

async function markPlayerVerified(player: TmPlayer): Promise<
  { ok: true; player: TmPlayer } | { ok: false; reason: "unavailable" }
> {
  if (player.emailVerifiedAt) return { ok: true, player };
  const db = admin();
  if (!db) return { ok: false, reason: "unavailable" };
  const marked = await db
    .from("tm_players")
    .update({ email_verified_at: new Date().toISOString() })
    .eq("id", player.id)
    .select(PLAYER_COLUMNS)
    .single();
  if (marked.error || !marked.data) {
    console.error("[tm-players] verify", marked.error?.code ?? "none");
    return { ok: false, reason: "unavailable" };
  }
  return { ok: true, player: mapPlayer(marked.data) };
}

async function attachUserIfUnset(playerId: string, userId: string): Promise<void> {
  const db = admin();
  if (!db) return;
  await db.from("tm_players").update({ user_id: userId }).eq("id", playerId).is("user_id", null);
}

/**
 * Open a verified tm player for an ESI account that already proved this email.
 * Stamps the auth user on the player. Does not write workspaces or billing.
 */
export async function ensureVerifiedPlayerForEmail(
  email: string,
  userId?: string | null,
): Promise<{ ok: true; player: TmPlayer } | { ok: false; reason: "unavailable" }> {
  const existing = await findPlayerByEmail(email);
  if (existing === "unavailable") return { ok: false, reason: "unavailable" };
  if (existing) {
    if (userId && existing.userId !== userId) await attachUserIfUnset(existing.id, userId);
    return markPlayerVerified(existing);
  }

  if (userId) {
    const linked = await findPlayerByUserId(userId);
    if (linked === "unavailable") return { ok: false, reason: "unavailable" };
    if (linked) return markPlayerVerified(linked);
  }

  for (const username of playerUsernameCandidates(email)) {
    const created = await createPlayer({ username, email, userId });
    if (created.ok) return markPlayerVerified(created.player);
    if (created.reason === "email") {
      const again = await findPlayerByEmail(email);
      if (again && again !== "unavailable") {
        if (userId && again.userId !== userId) await attachUserIfUnset(again.id, userId);
        return markPlayerVerified(again);
      }
      if (userId) {
        const linked = await findPlayerByUserId(userId);
        if (linked && linked !== "unavailable") return markPlayerVerified(linked);
      }
      return { ok: false, reason: "unavailable" };
    }
    if (created.reason === "unavailable") return { ok: false, reason: "unavailable" };
  }
  return { ok: false, reason: "unavailable" };
}

export async function findPlayerByEmail(email: string): Promise<TmPlayer | null | "unavailable"> {
  const db = admin();
  if (!db) return "unavailable";
  const { data, error } = await db
    .from("tm_players")
    .select(PLAYER_COLUMNS)
    .eq("email", email)
    .maybeSingle();
  if (error) {
    console.error("[tm-players] lookup", error.code ?? "none");
    return "unavailable";
  }
  return data ? mapPlayer(data) : null;
}

export async function findPlayerByUserId(userId: string): Promise<TmPlayer | null | "unavailable"> {
  const db = admin();
  if (!db) return "unavailable";
  const { data, error } = await db.from("tm_players").select(PLAYER_COLUMNS).eq("user_id", userId).maybeSingle();
  if (error) {
    console.error("[tm-players] user lookup", error.code ?? "none");
    return "unavailable";
  }
  return data ? mapPlayer(data) : null;
}

/** Stop a new signup from taking a name that already belongs to someone else. */
export async function playerSignupBlock(
  email: string,
  username: string,
): Promise<null | "unavailable" | "username" | "email"> {
  const db = admin();
  if (!db) return "unavailable";
  const byName = await db.from("tm_players").select("email, user_id").eq("username", username).maybeSingle();
  if (byName.error) return "unavailable";
  if (byName.data && byName.data.email !== email) return "username";
  const byEmail = await db.from("tm_players").select("username, user_id").eq("email", email).maybeSingle();
  if (byEmail.error) return "unavailable";
  if (byEmail.data && byEmail.data.username !== username && byEmail.data.user_id) return "email";
  return null;
}

/** Store this username and email on the ESI user's Time Travel player. */
export async function claimPlayerForUser(input: {
  username: string;
  email: string;
  userId: string;
}): Promise<{ ok: true; player: TmPlayer } | { ok: false; reason: "unavailable" | "username" | "email" }> {
  const db = admin();
  if (!db) return { ok: false, reason: "unavailable" };
  const byEmail = await db.from("tm_players").select(PLAYER_COLUMNS).eq("email", input.email).maybeSingle();
  if (byEmail.error) return { ok: false, reason: "unavailable" };
  const byUsername = await db.from("tm_players").select("id, email").eq("username", input.username).maybeSingle();
  if (byUsername.error) return { ok: false, reason: "unavailable" };

  const plan = playerClaimPlan({
    email: input.email,
    username: input.username,
    userId: input.userId,
    byEmail: byEmail.data
      ? { username: byEmail.data.username, userId: byEmail.data.user_id }
      : null,
    byUsername: byUsername.data ? { email: byUsername.data.email } : null,
  });
  if (plan === "username") return { ok: false, reason: "username" };
  if (plan === "email") return { ok: false, reason: "email" };
  if (plan === "insert") return createPlayer(input);
  if (!byEmail.data) return { ok: false, reason: "unavailable" };
  if (plan === "link" && byEmail.data.user_id === input.userId) return { ok: true, player: mapPlayer(byEmail.data) };

  const patch: { user_id: string; username?: string } = { user_id: input.userId };
  if (plan === "rename") patch.username = input.username;
  const updated = await db
    .from("tm_players")
    .update(patch)
    .eq("id", byEmail.data.id)
    .is("user_id", null)
    .select(PLAYER_COLUMNS)
    .maybeSingle();
  if (updated.error) {
    const target = uniqueTarget(updated.error);
    if (target === "username" || target === "email") return { ok: false, reason: target };
    console.error("[tm-players] claim", updated.error.code ?? "none");
    return { ok: false, reason: "unavailable" };
  }
  if (updated.data) return { ok: true, player: mapPlayer(updated.data) };
  const again = await findPlayerByEmail(input.email);
  if (
    again &&
    again !== "unavailable" &&
    again.userId === input.userId &&
    again.username === input.username
  ) {
    return { ok: true, player: again };
  }
  return { ok: false, reason: "email" };
}

/** Point an existing player row at this ESI user. Does not create a player or rename one. */
export async function rememberPlayerUser(email: string, userId: string): Promise<void> {
  const player = await findPlayerByEmail(email);
  if (!player || player === "unavailable" || player.userId) return;
  await attachUserIfUnset(player.id, userId);
}

async function issueEmailToken(playerId: string, purpose: "verify" | "signin"): Promise<string | "unavailable"> {
  const db = admin();
  if (!db) return "unavailable";
  const token = newToken();
  const { error } = await db.from("tm_email_tokens").insert({
    player_id: playerId,
    token_hash: hashToken(token),
    purpose,
    expires_at: new Date(Date.now() + EMAIL_TOKEN_MS).toISOString(),
  });
  if (error) {
    console.error("[tm-players] token", error.code ?? "none");
    return "unavailable";
  }
  return token;
}

export async function issueVerification(playerId: string): Promise<string | "unavailable"> {
  return issueEmailToken(playerId, "verify");
}

export async function issueSignIn(playerId: string): Promise<string | "unavailable"> {
  return issueEmailToken(playerId, "signin");
}

export async function consumeEmailToken(token: string): Promise<
  | { ok: true; player: TmPlayer; purpose: "verify" | "signin" }
  | { ok: false; reason: "unavailable" | "invalid" }
> {
  const db = admin();
  if (!db) return { ok: false, reason: "unavailable" };
  const tokenHash = hashToken(token);
  const { data, error } = await db
    .from("tm_email_tokens")
    .select("id, player_id, purpose, expires_at, consumed_at")
    .eq("token_hash", tokenHash)
    .maybeSingle();
  if (error) return { ok: false, reason: "unavailable" };
  if (!data || data.consumed_at) return { ok: false, reason: "invalid" };
  if (Date.parse(data.expires_at) < Date.now()) return { ok: false, reason: "invalid" };
  if (data.purpose !== "verify" && data.purpose !== "signin") return { ok: false, reason: "invalid" };

  const consumed = await db
    .from("tm_email_tokens")
    .update({ consumed_at: new Date().toISOString() })
    .eq("id", data.id)
    .is("consumed_at", null)
    .select("id");
  if (consumed.error || !consumed.data?.length) return { ok: false, reason: "invalid" };

  if (data.purpose === "verify") {
    const marked = await db
      .from("tm_players")
      .update({ email_verified_at: new Date().toISOString() })
      .eq("id", data.player_id)
      .select(PLAYER_COLUMNS)
      .single();
    if (marked.error || !marked.data) return { ok: false, reason: "unavailable" };
    return { ok: true, player: mapPlayer(marked.data), purpose: "verify" };
  }

  const { data: player, error: playerError } = await db
    .from("tm_players")
    .select(PLAYER_COLUMNS)
    .eq("id", data.player_id)
    .single();
  if (playerError || !player) return { ok: false, reason: "unavailable" };
  if (!player.email_verified_at) return { ok: false, reason: "invalid" };
  return { ok: true, player: mapPlayer(player), purpose: "signin" };
}

export async function openPlayerSession(playerId: string): Promise<string | "unavailable"> {
  const db = admin();
  if (!db) return "unavailable";
  const token = newToken();
  const { error } = await db.from("tm_player_sessions").insert({
    player_id: playerId,
    token_hash: hashToken(token),
    expires_at: new Date(Date.now() + SESSION_MS).toISOString(),
  });
  if (error) return "unavailable";
  return token;
}

export async function playerFromSessionToken(token: string | undefined | null): Promise<TmPlayer | null | "unavailable"> {
  if (!token) return null;
  const db = admin();
  if (!db) return "unavailable";
  const { data, error } = await db
    .from("tm_player_sessions")
    .select("player_id, expires_at")
    .eq("token_hash", hashToken(token))
    .maybeSingle();
  if (error) return "unavailable";
  if (!data) return null;
  if (Date.parse(data.expires_at) < Date.now()) return null;
  const player = await db
    .from("tm_players")
    .select(PLAYER_COLUMNS)
    .eq("id", data.player_id)
    .maybeSingle();
  if (player.error) return "unavailable";
  return player.data ? mapPlayer(player.data) : null;
}

export async function closePlayerSession(token: string | undefined | null): Promise<void> {
  if (!token) return;
  const db = admin();
  if (!db) return;
  await db.from("tm_player_sessions").delete().eq("token_hash", hashToken(token));
}

export type OpponentRow = { id: string; username: string; bestTimeMs: number; revealTier: number };

export async function listOpponents(): Promise<OpponentRow[] | "unavailable"> {
  const board = await leaderboard();
  if (board === "unavailable") return "unavailable";
  const db = admin();
  if (!db) return "unavailable";
  if (board.length === 0) return [];
  const { data, error } = await db.from("tm_players").select("id, username").in(
    "username",
    board.map((row) => row.username),
  );
  if (error || !data) return "unavailable";
  const ids = new Map(data.map((row) => [row.username, row.id]));
  return board.flatMap((row) => {
    const id = ids.get(row.username);
    if (!id) return [];
    return [{ id, username: row.username, bestTimeMs: row.bestTimeMs, revealTier: row.revealTier }];
  });
}

export async function leaderboard(): Promise<RankedPlayer[] | "unavailable"> {
  const db = admin();
  if (!db) return "unavailable";
  const { data, error } = await db
    .from("tm_results")
    .select("time_ms, player:tm_players(username)")
    .eq("challenge_id", COMPETITIVE_CHALLENGE.id)
    .eq("challenge_version", COMPETITIVE_CHALLENGE.version);
  if (error) return "unavailable";
  const best = new Map<string, number>();
  for (const row of data ?? []) {
    const player = row.player as { username?: string } | { username?: string }[] | null;
    const username = Array.isArray(player) ? player[0]?.username : player?.username;
    if (!username || typeof row.time_ms !== "number") continue;
    const prev = best.get(username);
    if (prev == null || row.time_ms < prev) best.set(username, row.time_ms);
  }
  return rankPlayers(
    [...best.entries()].map(([username, bestTimeMs]) => ({ username, bestTimeMs })),
    revealTierForTime,
  );
}

export async function personalBest(playerId: string): Promise<number | null | "unavailable"> {
  const db = admin();
  if (!db) return "unavailable";
  const { data, error } = await db
    .from("tm_results")
    .select("time_ms")
    .eq("player_id", playerId)
    .eq("challenge_id", COMPETITIVE_CHALLENGE.id)
    .eq("challenge_version", COMPETITIVE_CHALLENGE.version)
    .order("time_ms", { ascending: true })
    .limit(1);
  if (error) return "unavailable";
  return data?.[0]?.time_ms ?? null;
}

export async function startRun(input: {
  playerId: string;
  mode: GameMode;
  opponentId?: string | null;
}): Promise<
  | {
      ok: true;
      runId: string;
      startedAtMs: number;
      opponent: { username: string; timeMs: number } | null;
    }
  | { ok: false; reason: "unavailable" | "opponent" | "self" }
> {
  const db = admin();
  if (!db) return { ok: false, reason: "unavailable" };
  let opponent: { username: string; timeMs: number } | null = null;
  let opponentId: string | null = null;
  let opponentTime: number | null = null;
  if (input.mode === "beat-player") {
    if (!input.opponentId || input.opponentId === input.playerId) return { ok: false, reason: "self" };
    const { data, error } = await db
      .from("tm_results")
      .select("time_ms, player:tm_players(username)")
      .eq("player_id", input.opponentId)
      .eq("challenge_id", COMPETITIVE_CHALLENGE.id)
      .eq("challenge_version", COMPETITIVE_CHALLENGE.version)
      .order("time_ms", { ascending: true })
      .limit(1);
    if (error) return { ok: false, reason: "unavailable" };
    const row = data?.[0];
    const related = row?.player as { username?: string } | { username?: string }[] | null;
    const username = Array.isArray(related) ? related[0]?.username : related?.username;
    if (!row || typeof row.time_ms !== "number" || !username) return { ok: false, reason: "opponent" };
    opponent = { username, timeMs: row.time_ms };
    opponentId = input.opponentId;
    opponentTime = row.time_ms;
  }

  const startedAt = new Date();
  const { data, error } = await db
    .from("tm_runs")
    .insert({
      player_id: input.playerId,
      challenge_id: COMPETITIVE_CHALLENGE.id,
      challenge_version: COMPETITIVE_CHALLENGE.version,
      mode: input.mode,
      opponent_id: opponentId,
      opponent_time_ms: opponentTime,
      started_at: startedAt.toISOString(),
      status: "open",
    })
    .select("id, started_at")
    .single();
  if (error || !data) return { ok: false, reason: "unavailable" };
  return { ok: true, runId: data.id, startedAtMs: Date.parse(data.started_at), opponent };
}

type OpenRun = {
  id: string;
  player_id: string;
  status: string;
  started_at: string;
  mode: GameMode;
  opponent_time_ms: number | null;
};

async function openRunForPlayer(runId: string, playerId: string): Promise<OpenRun | "unavailable" | null> {
  const db = admin();
  if (!db) return "unavailable";
  const { data, error } = await db
    .from("tm_runs")
    .select("id, player_id, status, started_at, mode, opponent_time_ms")
    .eq("id", runId)
    .maybeSingle();
  if (error) return "unavailable";
  if (!data || data.player_id !== playerId || data.status !== "open") return null;
  return data as OpenRun;
}

export async function recordMove(input: {
  runId: string;
  playerId: string;
  direction: MoveDirection;
}): Promise<
  | { ok: true; index: number; solved: boolean }
  | { ok: false; reason: "unavailable" | "missing" | "edge" | "too_fast" | "illegal_step" }
> {
  const db = admin();
  if (!db) return { ok: false, reason: "unavailable" };
  const run = await openRunForPlayer(input.runId, input.playerId);
  if (run === "unavailable") return { ok: false, reason: "unavailable" };
  if (!run) return { ok: false, reason: "missing" };

  const { data: moves, error } = await db
    .from("tm_run_moves")
    .select("seq, direction, to_index, received_at")
    .eq("run_id", run.id)
    .order("seq", { ascending: true });
  if (error) return { ok: false, reason: "unavailable" };
  const list = moves ?? [];
  const index = list.length ? list[list.length - 1].to_index : COMPETITIVE_CHALLENGE.startIndex;
  const visits = [COMPETITIVE_CHALLENGE.startIndex, ...list.map((move) => move.to_index)];
  const step = applyDirection(COMPETITIVE_CHALLENGE, index, visits, input.direction);
  if (!step.ok) return { ok: false, reason: "edge" };

  const now = Date.now();
  const previous = list.length ? Date.parse(list[list.length - 1].received_at) : Date.parse(run.started_at);
  if (!Number.isFinite(previous) || now - previous < COMPETITIVE_CHALLENGE.minMoveGapMs) {
    return { ok: false, reason: "too_fast" };
  }

  const inserted = await db.from("tm_run_moves").insert({
    run_id: run.id,
    seq: list.length + 1,
    direction: input.direction,
    from_index: index,
    to_index: step.index,
    received_at: new Date(now).toISOString(),
  });
  if (inserted.error) return { ok: false, reason: "unavailable" };

  const replay = replayDirections(COMPETITIVE_CHALLENGE, [...list.map((move) => move.direction as MoveDirection), input.direction]);
  if (!replay.ok) return { ok: false, reason: "illegal_step" };
  return { ok: true, index: step.index, solved: replay.solved };
}

export async function finishRun(input: { runId: string; playerId: string }): Promise<
  | {
      ok: true;
      timeMs: number;
      moveCount: number;
      beatDoud: boolean;
      beatOpponent: boolean | null;
      revealTier: number;
      rank: number | null;
    }
  | { ok: false; reason: "unavailable" | "missing" | "no_moves" | "illegal_step" | "clock" | "too_fast" | "unsolved" }
> {
  const db = admin();
  if (!db) return { ok: false, reason: "unavailable" };
  const run = await openRunForPlayer(input.runId, input.playerId);
  if (run === "unavailable") return { ok: false, reason: "unavailable" };
  if (!run) return { ok: false, reason: "missing" };

  const { data: moves, error } = await db
    .from("tm_run_moves")
    .select("direction, received_at")
    .eq("run_id", run.id)
    .order("seq", { ascending: true });
  if (error) return { ok: false, reason: "unavailable" };

  const verdict = validateCompetitiveResult({
    challenge: COMPETITIVE_CHALLENGE,
    startedAtMs: Date.parse(run.started_at),
    moves: (moves ?? []).map((move) => ({
      direction: move.direction as MoveDirection,
      receivedAtMs: Date.parse(move.received_at),
    })),
  });
  if (!verdict.ok) {
    if (verdict.reason === "too_fast" || verdict.reason === "illegal_step" || verdict.reason === "clock") {
      await db.from("tm_runs").update({ status: "rejected", finished_at: new Date().toISOString() }).eq("id", run.id);
    }
    return verdict;
  }

  const saved = await db.from("tm_results").insert({
    run_id: run.id,
    player_id: input.playerId,
    challenge_id: COMPETITIVE_CHALLENGE.id,
    challenge_version: COMPETITIVE_CHALLENGE.version,
    time_ms: verdict.timeMs,
    move_count: verdict.moveCount,
  });
  if (saved.error) return { ok: false, reason: "unavailable" };
  await db.from("tm_runs").update({ status: "verified", finished_at: new Date().toISOString() }).eq("id", run.id);

  const board = await leaderboard();
  const player = await db.from("tm_players").select("username").eq("id", input.playerId).maybeSingle();
  const username = player.data?.username;
  const ranked = board === "unavailable" || !username ? null : board.find((row) => row.username === username) ?? null;
  return {
    ok: true,
    timeMs: verdict.timeMs,
    moveCount: verdict.moveCount,
    beatDoud: verdict.timeMs < COMPETITIVE_CHALLENGE.benchmarkMs,
    beatOpponent: run.mode === "beat-player" && run.opponent_time_ms != null ? verdict.timeMs < run.opponent_time_ms : null,
    revealTier: revealTierForTime(verdict.timeMs),
    rank: ranked?.rank ?? null,
  };
}

export async function readRun(runId: string, playerId: string): Promise<
  | {
      ok: true;
      index: number;
      startedAt: string;
      status: string;
      opponent: { username: string; timeMs: number } | null;
    }
  | { ok: false; reason: "unavailable" | "missing" }
> {
  const db = admin();
  if (!db) return { ok: false, reason: "unavailable" };
  const { data, error } = await db
    .from("tm_runs")
    .select("id, player_id, status, started_at, opponent_id, opponent_time_ms")
    .eq("id", runId)
    .maybeSingle();
  if (error) return { ok: false, reason: "unavailable" };
  if (!data || data.player_id !== playerId) return { ok: false, reason: "missing" };
  const { data: moves } = await db
    .from("tm_run_moves")
    .select("to_index")
    .eq("run_id", runId)
    .order("seq", { ascending: false })
    .limit(1);
  let opponent: { username: string; timeMs: number } | null = null;
  if (data.opponent_id && typeof data.opponent_time_ms === "number") {
    const named = await db.from("tm_players").select("username").eq("id", data.opponent_id).maybeSingle();
    if (named.data?.username) opponent = { username: named.data.username, timeMs: data.opponent_time_ms };
  }
  return {
    ok: true,
    index: moves?.[0]?.to_index ?? COMPETITIVE_CHALLENGE.startIndex,
    startedAt: data.started_at,
    status: data.status,
    opponent,
  };
}
