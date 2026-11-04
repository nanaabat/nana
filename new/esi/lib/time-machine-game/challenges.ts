import type { ChallengeDefinition } from "@/lib/time-machine-game/creation-history";

/**
 * Homepage puzzle.
 * Recorded states: idea, assembled object, a change, then a break.
 * The player starts on the break and rewinds to the assembled object.
 * That assembled state is the correct one: the change is the mutation that leads to the break.
 */
export const HOMEPAGE_CHALLENGE = {
  id: "homepage-v1",
  version: 1,
  nodes: [
    { id: "idea", form: "idea", stamp: "01" },
    { id: "assemble", form: "assemble", stamp: "02" },
    { id: "change", form: "change", stamp: "03" },
    { id: "break", form: "break", stamp: "04" },
  ],
  startIndex: 3,
  targetIndex: 1,
  requiredVisits: [1],
  moveLockMs: 680,
  minMoveGapMs: 420,
  perfectRun: ["rewind", "rewind"],
  benchmarkMs: 1360,
} as const satisfies ChallengeDefinition;

/**
 * Competitive geometry challenge, version 1.
 *
 * Tape (index):
 * 0 spark, 1 mark, 2 scaffold, 3 solid, 4 note, 5 revised, 6 slip, 7 fracture.
 *
 * A finish must land on solid (3), then revised (5), then fracture (7), then rewind to revised (5).
 * Revised is the final object: the design change, after the break has been seen.
 *
 * Scripted perfect run from index 0: seven fast-forwards and two rewinds.
 * 9 moves * 680ms lock = 6120ms. That duration is the perfect-run time.
 * Doud's benchmark is 8600ms: 2480ms of slack across the nine beats, tight, and still
 * reachable by a player who knows the path and stays on the animation lock.
 * The server rejects any gap under 420ms, so a burst faster than that cannot count.
 */
export const COMPETITIVE_CHALLENGE = {
  id: "geometry-v1",
  version: 1,
  nodes: [
    { id: "spark", form: "idea", stamp: "01" },
    { id: "mark", form: "idea", stamp: "02" },
    { id: "scaffold", form: "assemble", stamp: "03" },
    { id: "solid", form: "assemble", stamp: "04" },
    { id: "note", form: "change", stamp: "05" },
    { id: "revised", form: "change", stamp: "06" },
    { id: "slip", form: "break", stamp: "07" },
    { id: "fracture", form: "break", stamp: "08" },
  ],
  startIndex: 0,
  targetIndex: 5,
  requiredVisits: [3, 5, 7, 5],
  moveLockMs: 680,
  minMoveGapMs: 420,
  perfectRun: [
    "fast-forward",
    "fast-forward",
    "fast-forward",
    "fast-forward",
    "fast-forward",
    "fast-forward",
    "fast-forward",
    "rewind",
    "rewind",
  ],
  benchmarkMs: 8600,
} as const satisfies ChallengeDefinition;

/** Cinematic intro plays the homepage tape, then rewinds to the assembled state. */
export const INTRO_BEATS = [
  { atMs: 0, index: 0 },
  { atMs: 900, index: 1 },
  { atMs: 1900, index: 2 },
  { atMs: 3000, index: 3 },
  { atMs: 4200, index: 2 },
  { atMs: 5100, index: 1 },
] as const;

export const INTRO_DOUD_MS = 5800;
export const INTRO_CTA_MS = 6800;

export function challengeById(id: string): ChallengeDefinition | null {
  if (id === COMPETITIVE_CHALLENGE.id) return COMPETITIVE_CHALLENGE;
  if (id === HOMEPAGE_CHALLENGE.id) return HOMEPAGE_CHALLENGE;
  return null;
}
