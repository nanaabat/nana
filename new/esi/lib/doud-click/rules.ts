/**
 * Doud't Click. A short best-of-three tap race.
 * The same rules run in the browser and on the server. The server never trusts a posted total.
 */

export const ROUND_GAP_MS = 700;
export const MAX_COMBO = 3;
export const GOLDEN_POINTS = 2;
export const NORMAL_POINTS = 1;
export const MIN_CLICK_GAP_MS = 36;
export const CLOCK_GRACE_MS = 1500;
export const PLAY_WINDOW_MS = 180_000;
export const CLAIM_WINDOW_MS = 30 * 60 * 1000;
export const MAX_SAVED_POINTS = 500;
export const MAX_CLICKS = 48;

export const ROUNDS = [
  { durationMs: 8_000, firstSpawnMs: 420, spawnEveryMs: 1_000, lifeMs: 1_200, maxOnScreen: 2 },
  { durationMs: 7_000, firstSpawnMs: 320, spawnEveryMs: 760, lifeMs: 920, maxOnScreen: 3 },
  { durationMs: 6_000, firstSpawnMs: 240, spawnEveryMs: 560, lifeMs: 720, maxOnScreen: 3 },
] as const;

export type ClickOutcome = "win" | "loss" | "tie";

export type Target = {
  id: number;
  round: number;
  spawnAt: number;
  dueAt: number;
  x: number;
  y: number;
  golden: boolean;
};

export type ClickInput = { round: number; id: number; atMs: number };

export type RoundLive = {
  you: number;
  doud: number;
  combo: number;
  taken: number[];
  last: { id: number; who: "you" | "doud"; x: number; y: number; golden: boolean } | null;
};

export type AuditedMatch = {
  ok: true;
  youPoints: number;
  doudPoints: number;
  youRounds: number;
  doudRounds: number;
  roundsPlayed: number;
  outcome: ClickOutcome;
};

export type AuditFailure = { ok: false; reason: "shape" | "impossible" | "too_fast" };

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function roundRng(seed: number, round: number) {
  return mulberry32((seed ^ Math.imul(round + 1, 0x9e3779b9)) >>> 0);
}

export function buildRound(seed: number, roundIndex: number, idStart: number): Target[] {
  const spec = ROUNDS[roundIndex];
  if (!spec) return [];
  const rng = roundRng(seed, roundIndex);
  const targets: Target[] = [];
  let id = idStart;
  let cursor = spec.firstSpawnMs;
  while (cursor < spec.durationMs - 280 && targets.length < 16) {
    let at = cursor;
    let placed: Target | null = null;
    for (let wait = 0; wait < 6 && !placed; wait += 1) {
      const due = Math.min(spec.durationMs, at + spec.lifeMs);
      if (due - at < 280 || at >= spec.durationMs - 280) break;
      const alive = targets.filter((target) => at < target.dueAt && due > target.spawnAt);
      if (alive.length >= spec.maxOnScreen) {
        at += 160;
        continue;
      }
      for (let attempt = 0; attempt < 8; attempt += 1) {
        const x = Math.round((20 + rng() * 60) * 10) / 10;
        const y = Math.round((22 + rng() * 56) * 10) / 10;
        const clear = alive.every((target) => {
          const dx = x - target.x;
          const dy = y - target.y;
          return dx * dx + dy * dy >= 26 * 26;
        });
        if (!clear) continue;
        placed = {
          id,
          round: roundIndex,
          spawnAt: at,
          dueAt: due,
          x,
          y,
          golden: rng() < 0.18,
        };
        break;
      }
      if (!placed) at += 160;
    }
    if (!placed) break;
    targets.push(placed);
    id += 1;
    cursor = placed.spawnAt + spec.spawnEveryMs;
  }
  return targets;
}

export function buildMatch(seed: number): Target[][] {
  let next = 1;
  return ROUNDS.map((_, round) => {
    const targets = buildRound(seed, round, next);
    next = (targets[targets.length - 1]?.id ?? next - 1) + 1;
    return targets;
  });
}

function pointsFor(target: Target, combo: number): number {
  return (target.golden ? GOLDEN_POINTS : NORMAL_POINTS) * combo;
}

/** Live or final tally. Clicks that miss the window or arrive too close together do not score. */
export function scoreRound(targets: readonly Target[], clicks: readonly ClickInput[], nowMs: number): RoundLive {
  const byId = new Map(targets.map((target) => [target.id, target]));
  const ordered = [...clicks].filter((click) => click.atMs <= nowMs).sort((a, b) => a.atMs - b.atMs);
  const accepted: ClickInput[] = [];
  let lastAt = -1_000_000;
  const seen = new Set<number>();
  for (const click of ordered) {
    if (click.atMs - lastAt < MIN_CLICK_GAP_MS) continue;
    const target = byId.get(click.id);
    if (!target || seen.has(click.id)) continue;
    if (click.atMs < target.spawnAt || click.atMs >= target.dueAt) continue;
    seen.add(click.id);
    lastAt = click.atMs;
    accepted.push(click);
  }

  type Event = { at: number; kind: "click" | "due"; id: number };
  const events: Event[] = [];
  for (const target of targets) {
    if (target.dueAt <= nowMs) events.push({ at: target.dueAt, kind: "due", id: target.id });
  }
  for (const click of accepted) events.push({ at: click.atMs, kind: "click", id: click.id });
  events.sort((a, b) => a.at - b.at || (a.kind === "click" ? -1 : 1));

  let you = 0;
  let doud = 0;
  let combo = 1;
  const taken = new Set<number>();
  let last: RoundLive["last"] = null;
  for (const event of events) {
    if (taken.has(event.id)) continue;
    const target = byId.get(event.id);
    if (!target) continue;
    if (event.kind === "click") {
      taken.add(event.id);
      you += pointsFor(target, combo);
      combo = Math.min(MAX_COMBO, combo + 1);
      last = { id: target.id, who: "you", x: target.x, y: target.y, golden: target.golden };
      continue;
    }
    taken.add(event.id);
    doud += target.golden ? GOLDEN_POINTS : NORMAL_POINTS;
    combo = 1;
    last = { id: target.id, who: "doud", x: target.x, y: target.y, golden: target.golden };
  }

  return { you, doud, combo, taken: [...taken], last };
}

export function matchOutcome(youRounds: number, doudRounds: number): ClickOutcome {
  if (youRounds > doudRounds) return "win";
  if (doudRounds > youRounds) return "loss";
  return "tie";
}

export function minimumMatchMs(roundsPlayed: number): number {
  let ms = 0;
  for (let i = 0; i < roundsPlayed; i += 1) {
    ms += ROUNDS[i].durationMs;
    if (i > 0) ms += ROUND_GAP_MS;
  }
  return ms;
}

/** Loose ceiling for a played match. A legal tally always sits under it. */
export function maxPossiblePoints(match: readonly (readonly Target[])[], roundsPlayed: number): number {
  let max = 0;
  for (let round = 0; round < roundsPlayed; round += 1) {
    for (const target of match[round] ?? []) {
      max += (target.golden ? GOLDEN_POINTS : NORMAL_POINTS) * MAX_COMBO;
    }
  }
  return max;
}

function isClick(value: unknown): value is ClickInput {
  if (!value || typeof value !== "object") return false;
  const click = value as ClickInput;
  return (
    (click.round === 0 || click.round === 1 || click.round === 2) &&
    Number.isInteger(click.id) &&
    click.id > 0 &&
    Number.isInteger(click.atMs) &&
    click.atMs >= 0 &&
    click.atMs <= 60_000
  );
}

export function auditMatch(seed: number, clicks: unknown): AuditedMatch | AuditFailure {
  if (!Number.isInteger(seed) || seed <= 0) return { ok: false, reason: "shape" };
  if (!Array.isArray(clicks) || clicks.length > MAX_CLICKS) return { ok: false, reason: "shape" };
  if (!clicks.every(isClick)) return { ok: false, reason: "shape" };
  const list = clicks as ClickInput[];
  for (let i = 1; i < list.length; i += 1) {
    const prev = list[i - 1];
    const next = list[i];
    if (next.round < prev.round || (next.round === prev.round && next.atMs < prev.atMs)) {
      return { ok: false, reason: "shape" };
    }
  }
  const ids = new Set<number>();
  for (const click of list) {
    if (ids.has(click.id)) return { ok: false, reason: "impossible" };
    ids.add(click.id);
  }
  for (let round = 0; round < 3; round += 1) {
    const inRound = list.filter((click) => click.round === round);
    for (let i = 1; i < inRound.length; i += 1) {
      if (inRound[i].atMs - inRound[i - 1].atMs < MIN_CLICK_GAP_MS) return { ok: false, reason: "too_fast" };
    }
  }

  const match = buildMatch(seed);
  let youRounds = 0;
  let doudRounds = 0;
  let youPoints = 0;
  let doudPoints = 0;
  let roundsPlayed = 0;
  const seenRounds = new Set(list.map((click) => click.round));

  for (let round = 0; round < 3; round += 1) {
    if (youRounds >= 2 || doudRounds >= 2) {
      if (seenRounds.has(round)) return { ok: false, reason: "impossible" };
      break;
    }
    roundsPlayed += 1;
    const targets = match[round] ?? [];
    const byId = new Map(targets.map((target) => [target.id, target]));
    const duration = ROUNDS[round].durationMs;
    const roundClicks = list.filter((click) => click.round === round);
    for (const click of roundClicks) {
      const target = byId.get(click.id);
      if (!target) return { ok: false, reason: "impossible" };
      if (click.atMs < target.spawnAt || click.atMs >= target.dueAt || click.atMs > duration) {
        return { ok: false, reason: "impossible" };
      }
    }
    const scored = scoreRound(targets, roundClicks, duration);
    youPoints += scored.you;
    doudPoints += scored.doud;
    if (scored.you > scored.doud) youRounds += 1;
    else if (scored.doud > scored.you) doudRounds += 1;
  }

  if (youPoints > maxPossiblePoints(match, roundsPlayed) || youPoints > MAX_SAVED_POINTS) {
    return { ok: false, reason: "impossible" };
  }
  if (youPoints < 0 || doudPoints < 0 || doudPoints > MAX_SAVED_POINTS) {
    return { ok: false, reason: "impossible" };
  }

  return {
    ok: true,
    youPoints,
    doudPoints,
    youRounds,
    doudRounds,
    roundsPlayed,
    outcome: matchOutcome(youRounds, doudRounds),
  };
}

export function reactionFor(who: "you" | "doud", golden: boolean): string {
  if (who === "doud") return "Mine.";
  return golden ? "Oh." : "Nice.";
}
