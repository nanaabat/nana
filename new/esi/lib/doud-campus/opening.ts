/** First stop for a Doud Campus member, then Vault verse. */

export const DOUD_CAMPUS_OPENING_PATH = "/doudcampus";
export const DOUD_CAMPUS_VERSE_PATH = "/projects?tab=verse";
export const DOUD_CAMPUS_OPENED_COOKIE = "esi_doud_campus_opened";

/** Before the first opening, campus. After it, the verse of other people's vaults. */
export function campusAutomaticPath(opened: boolean): string {
  return opened ? DOUD_CAMPUS_VERSE_PATH : DOUD_CAMPUS_OPENING_PATH;
}

/** Site home and the signed-in board. Deep links stay put. */
export function isGenericHomePath(path: string | null | undefined): boolean {
  if (!path) return true;
  const bare = path.split(/[?#]/)[0]?.replace(/\/+$/, "") || "/";
  return bare === "/" || bare === "/workspace";
}

export function campusOpenedCookieOptions(): {
  httpOnly: true;
  sameSite: "lax";
  path: string;
  maxAge: number;
  secure: boolean;
} {
  return {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 400,
    secure: process.env.NODE_ENV === "production",
  };
}
