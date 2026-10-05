import { teamsPlanFromStripeProduct, type TeamsPlanId } from "@/lib/pricing/teams-plans";
import { normalizeTeamEmail, TEAM_SEAT_MAX, TEAM_SEAT_MIN } from "@/lib/teams/customer-team";

export type MembershipRef = {
  teamId: string;
  enterpriseId: string | null;
};

const ACTIVE = new Set(["active", "trialing"]);

export function assertPaidTeamsProduct(input: {
  product: string | null | undefined;
  status: string | null | undefined;
}): { ok: true; plan: TeamsPlanId } | { ok: false; message: string } {
  const plan = teamsPlanFromStripeProduct(input.product);
  if (!plan || !ACTIVE.has(String(input.status || ""))) {
    return { ok: false, message: "A paid team plan is required before opening a team." };
  }
  return { ok: true, plan };
}

export function clampPaidSeats(quantity: number | null | undefined): number {
  const seats = Math.floor(Number(quantity ?? 1));
  if (!Number.isFinite(seats) || seats < TEAM_SEAT_MIN) return TEAM_SEAT_MIN;
  return Math.min(TEAM_SEAT_MAX, seats);
}

export function emailDomain(email: string): string {
  const normalized = normalizeTeamEmail(email);
  const at = normalized.lastIndexOf("@");
  return at >= 0 ? normalized.slice(at + 1) : "";
}

export function assertCompanyDomain(email: string, domain: string): { ok: true } | { ok: false; message: string } {
  const want = String(domain || "").trim().toLowerCase().replace(/^@/, "");
  if (!want || !want.includes(".")) {
    return { ok: false, message: "Set the company email domain first." };
  }
  if (emailDomain(email) !== want) {
    return { ok: false, message: `Company seats use @${want}.` };
  }
  return { ok: true };
}

export function assertCompanySignIn(input: {
  email: string;
  domain: string;
  ssoIssuer: string | null | undefined;
  identityIssuers: string[];
}): { ok: true } | { ok: false; message: string } {
  const domainGate = assertCompanyDomain(input.email, input.domain);
  if (!domainGate.ok) return domainGate;
  const issuer = String(input.ssoIssuer || "").trim().replace(/\/$/, "").toLowerCase();
  if (!issuer) return { ok: true };
  const matched = input.identityIssuers.some(
    (value) => String(value || "").trim().replace(/\/$/, "").toLowerCase() === issuer,
  );
  if (!matched) {
    return { ok: false, message: "Sign in with the company identity provider." };
  }
  return { ok: true };
}

export function assertCanJoinTeam(input: {
  existing: MembershipRef[];
  targetTeamId: string;
  targetEnterpriseId: string | null;
}): { ok: true } | { ok: false; message: string } {
  if (input.existing.some((row) => row.teamId === input.targetTeamId)) {
    return { ok: false, message: "You are already on that team." };
  }
  if (!input.targetEnterpriseId) {
    if (input.existing.length > 0) {
      return {
        ok: false,
        message: "You are already on a team. A company account can hold more than one team.",
      };
    }
    return { ok: true };
  }
  const foreign = input.existing.find((row) => row.enterpriseId !== input.targetEnterpriseId);
  if (foreign) {
    return { ok: false, message: "That person is already on a team outside this company." };
  }
  return { ok: true };
}

export function uniqueReservedEmails(rows: { email: string; status: string }[]): number {
  const emails = new Set<string>();
  for (const row of rows) {
    if (row.status !== "active" && row.status !== "invited") continue;
    const email = normalizeTeamEmail(row.email);
    if (email) emails.add(email);
  }
  return emails.size;
}

export function assertEnterprisePool(input: {
  reservedPeople: number;
  seatCount: number;
}): { ok: true } | { ok: false; message: string } {
  if (input.reservedPeople >= input.seatCount) {
    return { ok: false, message: "Every company seat is reserved. Add a seat on the invoice before inviting." };
  }
  return { ok: true };
}

export function assertTeamCapWithinPool(input: {
  teamSeats: number;
  pool: number;
}): { ok: true; teamSeats: number } | { ok: false; message: string } {
  const teamSeats = clampPaidSeats(input.teamSeats);
  if (teamSeats > input.pool) {
    return { ok: false, message: "A team cannot reserve more seats than the company invoice." };
  }
  return { ok: true, teamSeats };
}

export function assertCanRemoveSeat(input: {
  actorRole: string;
  targetRole: string;
  actorEmail: string;
  targetEmail: string;
}): { ok: true } | { ok: false; message: string } {
  if (input.targetRole === "owner") {
    return { ok: false, message: "Hand the team to someone else before removing the owner." };
  }
  if (normalizeTeamEmail(input.actorEmail) === normalizeTeamEmail(input.targetEmail)) {
    return { ok: false, message: "Leave the team instead of removing your own seat." };
  }
  if (input.actorRole !== "owner" && input.actorRole !== "billing") {
    return { ok: false, message: "Only the team owner or the company billing admin can remove a seat." };
  }
  return { ok: true };
}

export function assertCanLeaveTeam(input: { role: string }): { ok: true } | { ok: false; message: string } {
  if (input.role === "owner") {
    return { ok: false, message: "Hand the team to someone else before leaving." };
  }
  return { ok: true };
}

export function assertCanTransferTeam(input: {
  actorRole: string;
  targetStatus: string;
}): { ok: true } | { ok: false; message: string } {
  if (input.actorRole !== "owner" && input.actorRole !== "billing") {
    return { ok: false, message: "Only the team owner or the company billing admin can hand off the team." };
  }
  if (input.targetStatus !== "active") {
    return { ok: false, message: "Hand the team to someone who already holds a seat." };
  }
  return { ok: true };
}

export function directoryDiff(input: {
  current: { email: string; role: string; status: string }[];
  nextEmails: string[];
  domain: string;
}): { ok: true; invite: string[]; remove: string[] } | { ok: false; message: string } {
  const next = new Set<string>();
  for (const raw of input.nextEmails) {
    const email = normalizeTeamEmail(raw);
    if (!email) continue;
    const domainGate = assertCompanyDomain(email, input.domain);
    if (!domainGate.ok) return domainGate;
    next.add(email);
  }
  const invite: string[] = [];
  const currentEmails = new Set(input.current.map((row) => normalizeTeamEmail(row.email)));
  for (const email of next) {
    if (!currentEmails.has(email)) invite.push(email);
  }
  const remove = input.current
    .filter((row) => row.role !== "owner" && !next.has(normalizeTeamEmail(row.email)))
    .map((row) => normalizeTeamEmail(row.email));
  return { ok: true, invite, remove };
}

export function auditCsv(rows: { createdAt: string; actorId: string; action: string; detail: string }[]): string {
  const lines = ["created_at,actor_id,action,detail"];
  for (const row of rows) {
    const cells = [row.createdAt, row.actorId, row.action, row.detail].map((value) => {
      const text = String(value || "").replaceAll('"', '""');
      return `"${text}"`;
    });
    lines.push(cells.join(","));
  }
  return lines.join("\n");
}
