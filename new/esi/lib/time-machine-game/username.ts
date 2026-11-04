const RESERVED = new Set(["doud", "admin", "esi", "support", "player", "system", "aba"]);

export type UsernameIssue = "empty" | "shape" | "reserved";

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

/**
 * Public player names: 3 to 20 chars, start with a letter, then letters, digits, underscore.
 * Comparison is case-insensitive. Reserved names stay with the machine and the company.
 */
export function validateUsername(raw: string): { ok: true; username: string } | { ok: false; reason: UsernameIssue } {
  const username = normalizeUsername(raw);
  if (!username) return { ok: false, reason: "empty" };
  if (!/^[a-z][a-z0-9_]{2,19}$/.test(username)) return { ok: false, reason: "shape" };
  if (RESERVED.has(username)) return { ok: false, reason: "reserved" };
  return { ok: true, username };
}

export function isUsernameTaken(candidate: string, existing: readonly string[]): boolean {
  const username = normalizeUsername(candidate);
  return existing.some((name) => normalizeUsername(name) === username);
}

export function normalizePlayerEmail(raw: string): string | null {
  const email = raw.trim().toLowerCase();
  if (email.length < 3 || email.length > 254) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return email;
}

export type RankedPlayer = {
  username: string;
  bestTimeMs: number;
  rank: number;
  revealTier: number;
};

/** Verified rows only. An empty input stays empty. */
export function rankPlayers(
  rows: readonly { username: string; bestTimeMs: number }[],
  revealTier: (timeMs: number) => number,
): RankedPlayer[] {
  const sorted = [...rows].sort(
    (a, b) => a.bestTimeMs - b.bestTimeMs || a.username.localeCompare(b.username),
  );
  return sorted.map((row, index) => ({
    username: row.username,
    bestTimeMs: row.bestTimeMs,
    rank: index + 1,
    revealTier: revealTier(row.bestTimeMs),
  }));
}

/** Leaderboard and public profiles. Email is never copied onto this shape. */
export function toPublicPlayer(input: { username: string; bestTimeMs: number | null }): {
  username: string;
  bestTimeMs: number | null;
} {
  return { username: input.username, bestTimeMs: input.bestTimeMs };
}
