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

export function buildHeyDoodSessionInfo(
  ringAllowed: boolean,
  uxOptedIn = false,
): HeyDoodSessionInfo {
  return {
    teacher_enabled: ringAllowed === true,
    ux_opted_in: uxOptedIn === true,
  };
}
