/**
 * Hey Dood session gate.
 * Ring off, missing flag, or disabled flag: the teacher stays dark.
 * Unknown flag is not treated as allowed.
 */

export type HeyDoodSessionInfo = {
  teacher_enabled: boolean;
  /** True after a Yes at install, or when Doud Campus terms already cover usage. */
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

/**
 * Plain Download is quiet. Voice only when the URL asks for buddy=voice.
 * The route still returns 403 when voice is asked and the account cannot have it.
 */
export function heyDoodBuddyForDownload(
  rawBuddy: string | null | undefined,
  voiceOpen: boolean,
): "quiet" | "voice" {
  if (rawBuddy?.trim().toLowerCase() !== "voice") return "quiet";
  // Asked for voice. The route returns 403 when voiceOpen is false.
  if (!voiceOpen) return "voice";
  return "voice";
}
