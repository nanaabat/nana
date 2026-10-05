/**
 * Customer team rules. A team pays per seat and may own many vaults.
 * GitHub org, Miro team, and Autodesk account all work this way:
 * the account is the boundary, projects are not the bill.
 */

export const TEAM_SEAT_MIN = 1;
export const TEAM_SEAT_MAX = 200;
export const TEAM_NAME_MAX = 80;
export const TEAM_LINE_MAX = 2000;

export type TeamRole = "owner" | "member";
export type TeamMemberStatus = "active" | "invited";

export type TeamMemberRef = {
  email: string;
  role: TeamRole;
  status: TeamMemberStatus;
};

export function normalizeTeamEmail(raw: string): string {
  return String(raw || "").trim().toLowerCase();
}

export function isTeamEmail(raw: string): boolean {
  const email = normalizeTeamEmail(raw);
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function teamSlug(name: string): string {
  const slug = String(name || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return slug || "team";
}

export function activeSeatCount(members: Pick<TeamMemberRef, "status">[]): number {
  return members.filter((member) => member.status === "active").length;
}

export function reservedSeatCount(members: Pick<TeamMemberRef, "status">[]): number {
  return members.filter((member) => member.status === "active" || member.status === "invited").length;
}

export function assertTeamCreate(input: { name: string; seatCount: number }):
  | { ok: true; name: string; seatCount: number }
  | { ok: false; message: string } {
  const name = String(input.name || "").trim();
  const seatCount = Math.floor(Number(input.seatCount));
  if (name.length < 2 || name.length > TEAM_NAME_MAX) {
    return { ok: false, message: "Team name needs 2 to 80 characters." };
  }
  if (!Number.isFinite(seatCount) || seatCount < TEAM_SEAT_MIN || seatCount > TEAM_SEAT_MAX) {
    return { ok: false, message: `Seat count must be ${TEAM_SEAT_MIN} to ${TEAM_SEAT_MAX}.` };
  }
  return { ok: true, name, seatCount };
}

export function managesTeam(role: TeamRole | string): boolean {
  return role === "owner" || role === "billing";
}

export function assertCanInvite(input: {
  actorRole: TeamRole | string;
  seatCount: number;
  members: TeamMemberRef[];
  email: string;
}): { ok: true; email: string } | { ok: false; message: string } {
  if (!managesTeam(input.actorRole)) {
    return { ok: false, message: "Only the team owner or the company billing admin can invite." };
  }
  if (!isTeamEmail(input.email)) {
    return { ok: false, message: "Enter a valid email." };
  }
  const email = normalizeTeamEmail(input.email);
  if (input.members.some((member) => normalizeTeamEmail(member.email) === email)) {
    return { ok: false, message: "That person is already on the team." };
  }
  if (reservedSeatCount(input.members) >= input.seatCount) {
    return { ok: false, message: "Every seat is reserved. Add a seat before inviting." };
  }
  return { ok: true, email };
}

export function assertCanAccept(input: {
  status: TeamMemberStatus | string;
  inviteEmail: string;
  userEmail: string;
  active: number;
  seatCount: number;
}): { ok: true } | { ok: false; message: string } {
  if (input.status !== "invited") {
    return { ok: false, message: "That invite is no longer open." };
  }
  if (normalizeTeamEmail(input.inviteEmail) !== normalizeTeamEmail(input.userEmail)) {
    return { ok: false, message: "Sign in with the invited email to take this seat." };
  }
  if (input.active >= input.seatCount) {
    return { ok: false, message: "No open seat. The owner needs to add one." };
  }
  return { ok: true };
}

export function assertCanSetSeats(input: {
  actorRole: TeamRole | string;
  seatCount: number;
  reserved: number;
}): { ok: true; seatCount: number } | { ok: false; message: string } {
  if (!managesTeam(input.actorRole)) {
    return { ok: false, message: "Only the team owner or the company billing admin can change seats." };
  }
  const seatCount = Math.floor(Number(input.seatCount));
  if (!Number.isFinite(seatCount) || seatCount < TEAM_SEAT_MIN || seatCount > TEAM_SEAT_MAX) {
    return { ok: false, message: `Seat count must be ${TEAM_SEAT_MIN} to ${TEAM_SEAT_MAX}.` };
  }
  if (seatCount < input.reserved) {
    return { ok: false, message: "Seat count cannot drop below people already on the team." };
  }
  return { ok: true, seatCount };
}

export function assertTeamSubline(input: {
  actorRole: TeamRole | string;
  name: string;
  existingSlugs: string[];
}): { ok: true; name: string; slug: string } | { ok: false; message: string } {
  if (!managesTeam(input.actorRole)) {
    return { ok: false, message: "Only the team owner or the company billing admin can open a subline." };
  }
  const name = String(input.name || "").trim();
  if (name.length < 1 || name.length > 40) {
    return { ok: false, message: "Subline name needs 1 to 40 characters." };
  }
  const slug = teamSlug(name);
  if (input.existingSlugs.includes(slug)) {
    return { ok: false, message: "That subline already exists." };
  }
  return { ok: true, name, slug };
}

export function assertTeamLine(input: {
  status: TeamMemberStatus | string;
  body: string;
}): { ok: true; body: string } | { ok: false; message: string } {
  if (input.status !== "active") {
    return { ok: false, message: "Accept the seat before posting on Team Line." };
  }
  const body = String(input.body || "").trim();
  if (!body) return { ok: false, message: "Write a message." };
  if (body.length > TEAM_LINE_MAX) {
    return { ok: false, message: "Team Line messages stay under 2000 characters." };
  }
  return { ok: true, body };
}
