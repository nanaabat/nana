import type { Ii1Pin } from "@/lib/morpho/ii1-pins";

/**
 * Pinterest + Instagram style work search:
 * - tokenize query (spaces / punctuation)
 * - score handle, name, title, caption (prefix > contains)
 * - soft recency when relevance is close
 * - empty query keeps discovery order (caller order)
 */

function tokenize(q: string): string[] {
  return q
    .toLowerCase()
    .split(/[^a-z0-9_@.]+/i)
    .map((t) => t.replace(/^@+/, "").trim())
    .filter((t) => t.length > 0);
}

function fieldScore(field: string, token: string): number {
  const f = field.toLowerCase().trim();
  if (!f || !token) return 0;
  if (f === token) return 100;
  if (f.startsWith(token)) return 72;
  const parts = f.split(/[^a-z0-9_@.]+/i).filter(Boolean);
  if (parts.some((p) => p === token)) return 64;
  if (parts.some((p) => p.startsWith(token))) return 48;
  if (f.includes(token)) return 28;
  return 0;
}

function pinRelevance(pin: Ii1Pin, tokens: string[]): number {
  if (tokens.length === 0) return 0;

  const handle = pin.handle || "";
  const name = pin.displayName || "";
  const title = pin.title || "";
  const caption = pin.caption || "";
  const vault = pin.projectId ? "vault chronicle cad" : "";

  let total = 0;
  let matched = 0;

  for (const token of tokens) {
    const scores = [
      fieldScore(handle, token) * 1.35,
      fieldScore(name, token) * 1.15,
      fieldScore(title, token) * 1.05,
      fieldScore(caption, token),
      fieldScore(vault, token) * 0.85,
    ];
    const best = Math.max(0, ...scores);
    if (best > 0) matched += 1;
    total += best;
  }

  // Prefer pins that hit every token (IG people + Pinterest AND feel).
  if (matched === 0) return 0;
  if (matched < tokens.length) {
    total *= matched / tokens.length;
  } else {
    total += 18 * tokens.length;
  }

  // Soft recency (does not override strong text matches).
  if (pin.createdAt) {
    const ageMs = Date.now() - Date.parse(pin.createdAt);
    if (Number.isFinite(ageMs) && ageMs >= 0) {
      const days = ageMs / 86_400_000;
      total += Math.max(0, 8 - days * 0.15);
    }
  }

  if (pin.mediaKind === "video") total += 1.5;
  if (pin.projectId) total += 1;

  return total;
}

/** Rank / filter pins for the Search grid. Empty query returns pins unchanged. */
export function rankIi1PinsForSearch(pins: Ii1Pin[], query: string): Ii1Pin[] {
  const tokens = tokenize(query);
  if (tokens.length === 0) return pins;

  const scored = pins
    .map((pin, index) => ({ pin, index, score: pinRelevance(pin, tokens) }))
    .filter((row) => row.score > 0);

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.index - b.index;
  });

  return scored.map((row) => row.pin);
}

export function ii1SearchTokens(query: string): string[] {
  return tokenize(query);
}
