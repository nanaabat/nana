/**
 * Guest look: public / unlisted Chronicle without People roster.
 */

export function guestLookAllowed(input: {
  visibility: string | null | undefined;
  role: string | null | undefined;
}): boolean {
  const vis = String(input.visibility || "").trim();
  if (vis === "public" || vis === "unlisted") return true;
  const role = String(input.role || "").trim();
  return role === "viewer" || role === "contributor" || role === "maintainer" || role === "owner" || role === "reviewer";
}

export function guestPeopleTabHidden(role: string | null | undefined): boolean {
  const r = String(role || "").trim();
  return r === "none" || r === "";
}

export function guestLookHref(projectId: string, origin?: string): string {
  const base = (origin || "").replace(/\/+$/, "");
  const path = `/projects/${projectId}?tab=chronicle&guest=1`;
  return base ? `${base}${path}` : path;
}

export const GUEST_LOOK_COPY =
  "Guest look: Chronicle + Pinup stills without People. Share public or unlisted, or invite Viewer.";
