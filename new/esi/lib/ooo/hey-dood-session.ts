/**
 * Hey Dood session gate.
 * Ring off, missing flag, or disabled flag: the teacher stays dark.
 * Unknown flag is not treated as allowed.
 */

export type HeyDoodSessionInfo = {
  teacher_enabled: boolean;
  /** True only after a Yes at Doud install (or settings). */
  ux_opted_in: boolean;
};

/** Staff plan, admin email, or an open hey_dood ring. */
export function heyDoodTeacherAllowed(opts: {
  ringAllowed: boolean;
  plan?: string | null;
  isStaff?: boolean;
}): boolean {
  return (
    opts.ringAllowed === true ||
    opts.plan === "staff" ||
    opts.isStaff === true
  );
}

export function buildHeyDoodSessionInfo(
  ringAllowed: boolean,
  uxOptedIn = false,
): HeyDoodSessionInfo {
  return {
    teacher_enabled: ringAllowed === true,
    ux_opted_in: uxOptedIn === true,
  };
}

/** Staff omitted buddy= on the normal /dood Download: stamp voice. */
export function heyDoodBuddyForDownload(
  rawBuddy: string | null | undefined,
  voiceOpen: boolean,
): "quiet" | "voice" {
  if (rawBuddy == null || rawBuddy.trim() === "") {
    return voiceOpen ? "voice" : "quiet";
  }
  return rawBuddy.trim().toLowerCase() === "voice" ? "voice" : "quiet";
}
