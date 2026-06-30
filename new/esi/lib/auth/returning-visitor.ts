/** Set after a successful sign-in — routes future visits to sign-in instead of signup. */
export const RETURNING_VISITOR_COOKIE = "esi_returning";

/** ~2 years */
export const RETURNING_VISITOR_MAX_AGE = 60 * 60 * 24 * 730;

export function isReturningVisitor(value: string | undefined | null): boolean {
  return value === "1";
}

export const BEGIN_PATH = "/begin";
