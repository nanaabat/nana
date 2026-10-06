import { describe, expect, it } from "vitest";
import {
  activeSeatCount,
  assertCanAccept,
  assertCanInvite,
  assertCanSetSeats,
  assertTeamCreate,
  assertTeamLine,
  assertTeamSubline,
  reservedSeatCount,
  teamSlug,
} from "@/lib/teams/customer-team";

const six = [
  { email: "ada@fomrfamr.com", role: "owner" as const, status: "active" as const },
  { email: "b@fomrfamr.com", role: "member" as const, status: "invited" as const },
];

describe("customer team seats", () => {
  it("slugs the team name", () => {
    expect(teamSlug("FomrFamr")).toBe("fomrfamr");
  });

  it("creates a team with a seat count, not a vault cap", () => {
    expect(assertTeamCreate({ name: "FomrFamr", seatCount: 6 }).ok).toBe(true);
    expect(assertTeamCreate({ name: "FomrFamr", seatCount: 0 }).ok).toBe(false);
  });

  it("reserves a seat for an invite and blocks a seventh person", () => {
    expect(reservedSeatCount(six)).toBe(2);
    expect(activeSeatCount(six)).toBe(1);
    const full = Array.from({ length: 6 }, (_, i) => ({
      email: `p${i}@fomrfamr.com`,
      role: "member" as const,
      status: "active" as const,
    }));
    expect(assertCanInvite({ actorRole: "owner", seatCount: 6, members: full, email: "new@fomrfamr.com" }).ok).toBe(
      false,
    );
    expect(assertCanInvite({ actorRole: "member", seatCount: 6, members: six, email: "c@fomrfamr.com" }).ok).toBe(
      false,
    );
    expect(assertCanInvite({ actorRole: "billing", seatCount: 6, members: six, email: "c@fomrfamr.com" }).ok).toBe(
      true,
    );
    expect(assertCanInvite({ actorRole: "owner", seatCount: 6, members: six, email: "c@fomrfamr.com" }).ok).toBe(
      true,
    );
  });

  it("accepts only the invited email when a seat is open", () => {
    expect(
      assertCanAccept({
        status: "invited",
        inviteEmail: "b@fomrfamr.com",
        userEmail: "other@fomrfamr.com",
        active: 1,
        seatCount: 6,
      }).ok,
    ).toBe(false);
    expect(
      assertCanAccept({
        status: "invited",
        inviteEmail: "b@fomrfamr.com",
        userEmail: "b@fomrfamr.com",
        active: 6,
        seatCount: 6,
      }).ok,
    ).toBe(false);
    expect(
      assertCanAccept({
        status: "invited",
        inviteEmail: "b@fomrfamr.com",
        userEmail: "B@fomrfamr.com",
        active: 1,
        seatCount: 6,
      }).ok,
    ).toBe(true);
  });

  it("lets the owner raise seats and refuses a count under the people already reserved", () => {
    expect(assertCanSetSeats({ actorRole: "owner", seatCount: 8, reserved: 6 }).ok).toBe(true);
    expect(assertCanSetSeats({ actorRole: "member", seatCount: 8, reserved: 2 }).ok).toBe(false);
    expect(assertCanSetSeats({ actorRole: "owner", seatCount: 5, reserved: 6 }).ok).toBe(false);
  });

  it("lets the owner open another subline and refuses a duplicate", () => {
    expect(assertTeamSubline({ actorRole: "owner", name: "Pinup", existingSlugs: ["general"] }).ok).toBe(true);
    expect(assertTeamSubline({ actorRole: "member", name: "Pinup", existingSlugs: ["general"] }).ok).toBe(false);
    expect(assertTeamSubline({ actorRole: "owner", name: "General", existingSlugs: ["general"] }).ok).toBe(false);
  });

  it("keeps Team Line to people who hold a seat", () => {
    expect(assertTeamLine({ status: "invited", body: "hello" }).ok).toBe(false);
    expect(assertTeamLine({ status: "active", body: "  boards are up  " })).toEqual({
      ok: true,
      body: "boards are up",
    });
  });
});
