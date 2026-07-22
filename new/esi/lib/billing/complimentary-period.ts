/** Default free complimentary window (email grants, single-use codes). */
export const COMPLIMENTARY_ACCESS_DAYS = 30;

/** Longer window for reusable / env QA bypass codes. */
export const COMPLIMENTARY_REUSABLE_ACCESS_DAYS = 365;

export function complimentaryPeriodEndIso(days: number, from: Date = new Date()): string {
  const end = new Date(from.getTime());
  end.setUTCDate(end.getUTCDate() + days);
  return end.toISOString();
}
