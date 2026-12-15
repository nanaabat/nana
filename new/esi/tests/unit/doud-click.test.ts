import { describe, expect, it } from "vitest";
import { buildClickBoard, weekStartUtc } from "@/lib/doud-click/board";
import {
  MAX_SAVED_POINTS,
  ROUNDS,
  auditMatch,
  buildMatch,
  minimumMatchMs,
  scoreRound,
  type ClickInput,
  type Target,
} from "@/lib/doud-click/rules";
import { validateClickUsername } from "@/lib/doud-click/username";

function takeAll(seed: number, rounds: number): ClickInput[] {
  const match = buildMatch(seed);
  const clicks: ClickInput[] = [];
  for (let round = 0; round < rounds; round += 1) {
    let last = -1_000;
    for (const target of match[round]) {
      const at = Math.max(target.spawnAt, last + 36);
      if (at >= target.dueAt) throw new Error(`no window for ${target.id}`);
      clicks.push({ round, id: target.id, atMs: at });
      last = at;
    }
  }
  return clicks;
}

describe("doud click rules", () => {
  it("builds the same match twice and keeps targets inside the stage", () => {
    const first = buildMatch(42);
    expect(first).toEqual(buildMatch(42));
    expect(first).toHaveLength(3);
    const ids = new Set<number>();
    for (const [round, targets] of first.entries()) {
      expect(targets.length).toBeGreaterThanOrEqual(4);
      for (const target of targets) {
        expect(ids.has(target.id)).toBe(false);
        ids.add(target.id);
        expect(target.round).toBe(round);
        expect(target.x).toBeGreaterThanOrEqual(20);
        expect(target.x).toBeLessThanOrEqual(80);
        expect(target.y).toBeGreaterThanOrEqual(22);
        expect(target.y).toBeLessThanOrEqual(78);
        expect(target.dueAt).toBeGreaterThan(target.spawnAt);
        expect(target.dueAt).toBeLessThanOrEqual(ROUNDS[round].durationMs);
      }
    }
  });

  it("sometimes deals a golden moment and never makes every moment golden", () => {
    let golden = false;
    let plain = false;
    for (let seed = 1; seed <= 40; seed += 1) {
      for (const round of buildMatch(seed)) {
        if (round.some((target) => target.golden)) golden = true;
        if (round.some((target) => !target.golden)) plain = true;
      }
    }
    expect(golden).toBe(true);
    expect(plain).toBe(true);
  });

  it("scores a streak, a golden moment, and a steal in time order", () => {
    const targets: Target[] = [
      { id: 1, round: 0, spawnAt: 0, dueAt: 500, x: 50, y: 50, golden: false },
      { id: 2, round: 0, spawnAt: 0, dueAt: 1000, x: 20, y: 20, golden: true },
      { id: 3, round: 0, spawnAt: 80, dueAt: 1000, x: 70, y: 60, golden: false },
    ];
    const both = scoreRound(targets, [
      { round: 0, id: 2, atMs: 100 },
      { round: 0, id: 3, atMs: 200 },
    ], 1000);
    expect(both.you).toBe(2 * 1 + 1 * 2);
    expect(both.doud).toBe(1);
    expect(both.combo).toBe(1);

    const early = scoreRound(targets, [{ round: 0, id: 2, atMs: 100 }], 1000);
    expect(early.you).toBe(2);
    expect(early.doud).toBe(1 + 1);

    const missed = scoreRound(targets, [], 1000);
    expect(missed.you).toBe(0);
    expect(missed.doud).toBe(1 + 2 + 1);
  });

  it("ignores a click that lands on a moment Doud already took", () => {
    const targets: Target[] = [{ id: 1, round: 0, spawnAt: 0, dueAt: 400, x: 40, y: 40, golden: false }];
    const late = scoreRound(targets, [{ round: 0, id: 1, atMs: 400 }], 400);
    expect(late.you).toBe(0);
    expect(late.doud).toBe(1);
  });

  it("accepts a full clear and stops a best of three at two wins", () => {
    const clicks = takeAll(7, 2);
    const saved = auditMatch(7, clicks);
    expect(saved.ok).toBe(true);
    if (!saved.ok) return;
    expect(saved.outcome).toBe("win");
    expect(saved.roundsPlayed).toBe(2);
    expect(saved.doudPoints).toBe(0);
    expect(saved.youPoints).toBeGreaterThan(0);
    expect(saved.youPoints).toBeLessThanOrEqual(MAX_SAVED_POINTS);
    expect(auditMatch(7, [...clicks, { round: 2, id: 999, atMs: 300 }])).toEqual({ ok: false, reason: "impossible" });
  });

  it("gives a missed match to Doud after two rounds", () => {
    const saved = auditMatch(3, []);
    expect(saved.ok).toBe(true);
    if (!saved.ok) return;
    expect(saved.outcome).toBe("loss");
    expect(saved.youPoints).toBe(0);
    expect(saved.youRounds).toBe(0);
    expect(saved.doudRounds).toBe(2);
    expect(saved.roundsPlayed).toBe(2);
    expect(saved.doudPoints).toBeGreaterThan(0);
  });

  it("rejects a posted total that was not played", () => {
    expect(auditMatch(4, { youPoints: 999 })).toEqual({ ok: false, reason: "shape" });
    expect(auditMatch(4, [{ round: 0, id: 1, atMs: 1 }, { round: 0, id: 1, atMs: 80 }])).toEqual({
      ok: false,
      reason: "impossible",
    });
    const match = buildMatch(4);
    const first = match[0][0];
    const second = match[0][1];
    expect(
      auditMatch(4, [
        { round: 0, id: first.id, atMs: first.spawnAt },
        { round: 0, id: second.id, atMs: first.spawnAt + 10 },
      ]),
    ).toEqual({ ok: false, reason: "too_fast" });
    expect(auditMatch(4, [{ round: 0, id: first.id, atMs: first.dueAt }])).toEqual({
      ok: false,
      reason: "impossible",
    });
  });

  it("waits out the rounds that were actually played", () => {
    expect(minimumMatchMs(2)).toBe(ROUNDS[0].durationMs + 700 + ROUNDS[1].durationMs);
    expect(minimumMatchMs(3)).toBe(minimumMatchMs(2) + 700 + ROUNDS[2].durationMs);
  });
});

describe("doud click names", () => {
  it("accepts a short handle and rejects shape, reserved names, and slurs", () => {
    expect(validateClickUsername("  Ada_1 ")).toEqual({ ok: true, username: "ada_1" });
    expect(validateClickUsername("123")).toEqual({ ok: true, username: "123" });
    expect(validateClickUsername("ab")).toEqual({ ok: false, reason: "shape" });
    expect(validateClickUsername("a".repeat(17))).toEqual({ ok: false, reason: "shape" });
    expect(validateClickUsername("has space")).toEqual({ ok: false, reason: "shape" });
    expect(validateClickUsername("___")).toEqual({ ok: false, reason: "shape" });
    expect(validateClickUsername("doud")).toEqual({ ok: false, reason: "reserved" });
    expect(validateClickUsername("d0ud")).toEqual({ ok: false, reason: "reserved" });
    expect(validateClickUsername("n1gg3r")).toEqual({ ok: false, reason: "profanity" });
    expect(validateClickUsername("fu_ck")).toEqual({ ok: false, reason: "profanity" });
    expect(validateClickUsername("classic")).toEqual({ ok: true, username: "classic" });
    expect(validateClickUsername("therapist")).toEqual({ ok: true, username: "therapist" });
    expect(validateClickUsername("cocktail")).toEqual({ ok: true, username: "cocktail" });
  });
});

describe("doud click board", () => {
  it("stays empty until there are scores", () => {
    expect(buildClickBoard([], null)).toEqual({ rows: [], you: null });
  });

  it("ranks the best score and keeps a player outside the top ten", () => {
    const scores = Array.from({ length: 12 }, (_, index) => ({
      username: `p${index}`,
      points: 100 - index,
      atMs: index + 1,
    }));
    const board = buildClickBoard(scores, "p11");
    expect(board.rows).toHaveLength(10);
    expect(board.rows.some((row) => row.username === "p11")).toBe(false);
    expect(board.rows[0]).toMatchObject({ rank: 1, username: "p0", points: 100, you: false });
    expect(board.you).toEqual({ rank: 12, username: "p11", points: 89, you: true });
  });

  it("breaks a points tie toward the earlier score", () => {
    const board = buildClickBoard(
      [
        { username: "bea", points: 10, atMs: 50 },
        { username: "ada", points: 10, atMs: 20 },
        { username: "ada", points: 4, atMs: 10 },
      ],
      "ada",
    );
    expect(board.rows.map((row) => row.username)).toEqual(["ada", "bea"]);
    expect(board.you?.rank).toBe(1);
  });

  it("starts the week on Monday UTC", () => {
    expect(weekStartUtc(new Date("2026-12-09T15:00:00.000Z"))).toBe("2026-12-07T00:00:00.000Z");
    expect(weekStartUtc(new Date("2026-12-07T00:00:00.000Z"))).toBe("2026-12-07T00:00:00.000Z");
    expect(weekStartUtc(new Date("2026-12-13T23:00:00.000Z"))).toBe("2026-12-07T00:00:00.000Z");
  });
});
