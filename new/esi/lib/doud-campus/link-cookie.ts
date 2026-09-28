/** HttpOnly handoff from Join Campus submit to the Google callback in the same browser. */
export const DOUD_CAMPUS_LINK_COOKIE = "doud_campus_link";
export const DOUD_CAMPUS_LINK_MAX_AGE = 60 * 30;

const SIGNUP_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function parseDoudCampusLinkId(raw: string | null | undefined): string | null {
  const value = raw?.trim().toLowerCase() ?? "";
  return SIGNUP_ID.test(value) ? value : null;
}

export function doudCampusLinkCookieOptions(maxAge = DOUD_CAMPUS_LINK_MAX_AGE) {
  return {
    path: "/",
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    maxAge,
  };
}
