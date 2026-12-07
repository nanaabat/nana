import type { ClickOutcome } from "@/lib/doud-click/rules";

export type StoredClickScore = {
  username: string;
  points: number;
  atMs: number;
};

export type BoardRow = {
  rank: number;
  username: string;
  points: number;
  you: boolean;
};

export type ClickBoardPayload = {
  rows: BoardRow[];
  you: BoardRow | null;
};

export type RecentClickScore = {
  points: number;
  outcome: ClickOutcome;
};

/** Monday 00:00 UTC of the week that contains `now`. */
export function weekStartUtc(now: Date): string {
  const day = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const weekday = day.getUTCDay();
  const delta = weekday === 0 ? 6 : weekday - 1;
  day.setUTCDate(day.getUTCDate() - delta);
  return day.toISOString();
}

/**
 * One row per player: their best points, earlier best first on a tie.
 * Ranks are 1-based after that ordering. `you` is included even outside `limit`.
 */
export function buildClickBoard(
  scores: readonly StoredClickScore[],
  you: string | null,
  limit = 10,
): ClickBoardPayload {
  const best = new Map<string, { points: number; atMs: number }>();
  for (const score of scores) {
    if (!score.username || !Number.isFinite(score.points)) continue;
    const prev = best.get(score.username);
    if (!prev || score.points > prev.points || (score.points === prev.points && score.atMs < prev.atMs)) {
      best.set(score.username, { points: score.points, atMs: score.atMs });
    }
  }
  const ranked = [...best.entries()]
    .map(([username, row]) => ({ username, points: row.points, atMs: row.atMs }))
    .sort((a, b) => b.points - a.points || a.atMs - b.atMs || a.username.localeCompare(b.username))
    .map((row, index) => ({
      rank: index + 1,
      username: row.username,
      points: row.points,
      you: you != null && row.username === you,
    }));
  return {
    rows: ranked.slice(0, limit),
    you: you == null ? null : (ranked.find((row) => row.you) ?? null),
  };
}
