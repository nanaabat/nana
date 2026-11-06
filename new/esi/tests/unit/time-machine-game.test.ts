import { describe, expect, it } from "vitest";
import { COMPETITIVE_CHALLENGE, HOMEPAGE_CHALLENGE } from "@/lib/time-machine-game/challenges";
import {
  applyDirection,
  initialVisits,
  isChallengeSolved,
  perfectRunDurationMs,
  replayDirections,
} from "@/lib/time-machine-game/creation-history";
import { revealThresholds, revealTierForTime } from "@/lib/time-machine-game/reveal";
import { beatsBenchmark, validateCompetitiveResult } from "@/lib/time-machine-game/validate-result";
import {
  isUsernameTaken,
  playerUsernameCandidates,
  rankPlayers,
  toPublicPlayer,
  validateUsername,
} from "@/lib/time-machine-game/username";
import { verifiedAccountEmail } from "@/lib/time-machine-game/verified-account-email";

function movesAt(directions: readonly ("rewind" | "fast-forward")[], start: number, gap: number) {
  return directions.map((direction, index) => ({
    direction,
    receivedAtMs: start + gap * (index + 1),
  }));
}

describe("creation history transitions", () => {
  it("rewinds and fast-forwards one state at a time", () => {
    const start = HOMEPAGE_CHALLENGE.startIndex;
    const visits = initialVisits(HOMEPAGE_CHALLENGE);
    const once = applyDirection(HOMEPAGE_CHALLENGE, start, visits, "rewind");
    expect(once.ok).toBe(true);
    if (!once.ok) return;
    expect(once.index).toBe(2);
    const twice = applyDirection(HOMEPAGE_CHALLENGE, once.index, once.visits, "rewind");
    expect(twice.ok).toBe(true);
    if (!twice.ok) return;
    expect(twice.index).toBe(HOMEPAGE_CHALLENGE.targetIndex);
    const back = applyDirection(HOMEPAGE_CHALLENGE, twice.index, twice.visits, "fast-forward");
    expect(back.ok).toBe(true);
    if (!back.ok) return;
    expect(back.index).toBe(2);
  });

  it("refuses to walk off either end", () => {
    expect(applyDirection(HOMEPAGE_CHALLENGE, 0, [0], "rewind").ok).toBe(false);
    const last = HOMEPAGE_CHALLENGE.nodes.length - 1;
    expect(applyDirection(HOMEPAGE_CHALLENGE, last, [last], "fast-forward").ok).toBe(false);
  });

  it("detects the homepage assembled state and ignores the break", () => {
    const visits = initialVisits(HOMEPAGE_CHALLENGE);
    expect(isChallengeSolved(HOMEPAGE_CHALLENGE, visits, HOMEPAGE_CHALLENGE.startIndex)).toBe(false);
    const replay = replayDirections(HOMEPAGE_CHALLENGE, HOMEPAGE_CHALLENGE.perfectRun);
    expect(replay.ok).toBe(true);
    if (!replay.ok) return;
    expect(replay.index).toBe(1);
    expect(HOMEPAGE_CHALLENGE.nodes[replay.index]?.id).toBe("assemble");
    expect(replay.solved).toBe(true);
    expect(isChallengeSolved(HOMEPAGE_CHALLENGE, replay.visits, 3)).toBe(false);
  });

  it("solves the competitive tape only on the scripted perfect run", () => {
    const perfect = replayDirections(COMPETITIVE_CHALLENGE, COMPETITIVE_CHALLENGE.perfectRun);
    expect(perfect.ok).toBe(true);
    if (!perfect.ok) return;
    expect(perfect.solved).toBe(true);
    expect(perfect.index).toBe(5);
    expect(COMPETITIVE_CHALLENGE.nodes[perfect.index]?.id).toBe("revised");
    expect(perfectRunDurationMs(COMPETITIVE_CHALLENGE)).toBe(6120);

    const stoppedEarly = replayDirections(COMPETITIVE_CHALLENGE, [
      "fast-forward",
      "fast-forward",
      "fast-forward",
      "fast-forward",
      "fast-forward",
    ]);
    expect(stoppedEarly.ok).toBe(true);
    if (!stoppedEarly.ok) return;
    expect(stoppedEarly.solved).toBe(false);
  });
});

describe("server result validation", () => {
  const start = 1_700_000_000_000;

  it("accepts a perfect run timed on the server clock", () => {
    const result = validateCompetitiveResult({
      challenge: COMPETITIVE_CHALLENGE,
      startedAtMs: start,
      moves: movesAt(COMPETITIVE_CHALLENGE.perfectRun, start, COMPETITIVE_CHALLENGE.moveLockMs),
    });
    expect(result).toEqual({ ok: true, timeMs: 6120, moveCount: 9 });
    if (result.ok) expect(beatsBenchmark(COMPETITIVE_CHALLENGE, result.timeMs)).toBe(true);
  });

  it("rejects a burst that is faster than the move gap", () => {
    const result = validateCompetitiveResult({
      challenge: COMPETITIVE_CHALLENGE,
      startedAtMs: start,
      moves: movesAt(COMPETITIVE_CHALLENGE.perfectRun, start, 50),
    });
    expect(result).toEqual({ ok: false, reason: "too_fast" });
  });

  it("rejects an impossible sequence and an unfinished tape", () => {
    const offTheEnd = validateCompetitiveResult({
      challenge: COMPETITIVE_CHALLENGE,
      startedAtMs: start,
      moves: movesAt(
        Array.from({ length: 9 }, () => "fast-forward" as const),
        start,
        700,
      ),
    });
    expect(offTheEnd).toEqual({ ok: false, reason: "illegal_step" });

    const unfinished = validateCompetitiveResult({
      challenge: COMPETITIVE_CHALLENGE,
      startedAtMs: start,
      moves: movesAt(["fast-forward", "fast-forward", "rewind"], start, 700),
    });
    expect(unfinished).toEqual({ ok: false, reason: "unsolved" });
  });

  it("rejects a reversed clock and an empty run", () => {
    expect(
      validateCompetitiveResult({
        challenge: COMPETITIVE_CHALLENGE,
        startedAtMs: start,
        moves: [
          { direction: "fast-forward", receivedAtMs: start + 500 },
          { direction: "fast-forward", receivedAtMs: start + 400 },
        ],
      }),
    ).toEqual({ ok: false, reason: "clock" });
    expect(
      validateCompetitiveResult({ challenge: COMPETITIVE_CHALLENGE, startedAtMs: start, moves: [] }),
    ).toEqual({ ok: false, reason: "no_moves" });
  });

  it("does not treat a tie with the benchmark as a win", () => {
    expect(beatsBenchmark(COMPETITIVE_CHALLENGE, COMPETITIVE_CHALLENGE.benchmarkMs)).toBe(false);
    expect(beatsBenchmark(COMPETITIVE_CHALLENGE, COMPETITIVE_CHALLENGE.benchmarkMs - 1)).toBe(true);
  });
});

describe("player names", () => {
  it("normalizes and rejects short, symbolic, and reserved names", () => {
    expect(validateUsername("  Ada ")).toEqual({ ok: true, username: "ada" });
    expect(validateUsername("ab")).toEqual({ ok: false, reason: "shape" });
    expect(validateUsername("1ada")).toEqual({ ok: false, reason: "shape" });
    expect(validateUsername("doud")).toEqual({ ok: false, reason: "reserved" });
    expect(validateUsername("DOUD")).toEqual({ ok: false, reason: "reserved" });
    expect(validateUsername("a".repeat(21))).toEqual({ ok: false, reason: "shape" });
  });

  it("treats usernames as the same name regardless of case", () => {
    expect(isUsernameTaken("Ada", ["ada"])).toBe(true);
    expect(isUsernameTaken("ada", ["ada"])).toBe(true);
    expect(isUsernameTaken("ada_2", ["ada"])).toBe(false);
  });

  it("keeps email off the public player shape", () => {
    const pub = toPublicPlayer({ username: "ada", bestTimeMs: 7000 });
    expect(pub).toEqual({ username: "ada", bestTimeMs: 7000 });
    expect(Object.keys(pub)).toEqual(["username", "bestTimeMs"]);
  });
});

describe("reveal thresholds", () => {
  it("pins the geometry-v1 bounds to the benchmark and the perfect run", () => {
    const rows = revealThresholds();
    expect(rows.map((row) => [row.tier, row.maxMs])).toEqual([
      [6, 6120],
      [5, 7360],
      [4, 8599],
      [3, 12000],
      [2, 16000],
      [1, Number.POSITIVE_INFINITY],
    ]);
  });

  it("opens the frame as the verified time improves, and stays empty with no result", () => {
    expect(revealTierForTime(null)).toBe(0);
    expect(revealTierForTime(20000)).toBe(1);
    expect(revealTierForTime(16000)).toBe(2);
    expect(revealTierForTime(12000)).toBe(3);
    expect(revealTierForTime(8600)).toBe(3);
    expect(revealTierForTime(8599)).toBe(4);
    expect(revealTierForTime(7360)).toBe(5);
    expect(revealTierForTime(6120)).toBe(6);
    expect(revealTierForTime(5000)).toBe(6);
  });

  it("builds a playable name from an email without using reserved words", () => {
    expect(playerUsernameCandidates("Ada.Maker@studio.com")[0]).toBe("adamaker");
    expect(playerUsernameCandidates("player@studio.com")[0]).toBe("human");
    for (const name of playerUsernameCandidates("a@b.co")) {
      expect(validateUsername(name).ok).toBe(true);
    }
  });

  it("accepts a confirmed account email and refuses an unconfirmed one", () => {
    expect(verifiedAccountEmail({ email: "Ada@Studio.com", email_confirmed_at: "2026-11-06T00:00:00Z" })).toBe(
      "ada@studio.com",
    );
    expect(verifiedAccountEmail({ email: "ada@studio.com", identities: [{ provider: "google" }] })).toBe(
      "ada@studio.com",
    );
    expect(verifiedAccountEmail({ email: "ada@studio.com" })).toBeNull();
    expect(verifiedAccountEmail(null)).toBeNull();
  });

  it("ranks only the rows it is given", () => {
    expect(rankPlayers([], revealTierForTime)).toEqual([]);
    expect(
      rankPlayers(
        [
          { username: "bea", bestTimeMs: 9000 },
          { username: "ada", bestTimeMs: 7000 },
        ],
        revealTierForTime,
      ),
    ).toEqual([
      { username: "ada", bestTimeMs: 7000, rank: 1, revealTier: 5 },
      { username: "bea", bestTimeMs: 9000, rank: 2, revealTier: 3 },
    ]);
  });
});
