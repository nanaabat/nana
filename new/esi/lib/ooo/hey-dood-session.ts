/**
 * Hey Dood session gate.
 * Ring off, missing flag, or disabled flag: the teacher stays dark.
 * Unknown flag is not treated as allowed.
 */

export type HeyDoodSessionInfo = {
  teacher_enabled: boolean;
};

export function buildHeyDoodSessionInfo(ringAllowed: boolean): HeyDoodSessionInfo {
  return { teacher_enabled: ringAllowed === true };
}
