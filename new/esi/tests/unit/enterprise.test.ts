import { describe, expect, it } from "vitest";
import {
  assertCanJoinTeam,
  assertCanLeaveTeam,
  assertCanRemoveSeat,
  assertCanTransferTeam,
  assertCompanySignIn,
  assertEnterprisePool,
  assertPaidTeamsProduct,
  auditCsv,
  clampPaidSeats,
  directoryDiff,
} from "@/lib/teams/enterprise";

describe("company account", () => {
  it("requires a paid team plan and uses the invoice quantity", () => {
    expect(assertPaidTeamsProduct({ product: "pro_beta", status: "active" }).ok).toBe(false);
    expect(assertPaidTeamsProduct({ product: "teams_core", status: "active" }).ok).toBe(true);
    expect(clampPaidSeats(6)).toBe(6);
    expect(clampPaidSeats(0)).toBe(1);
  });

  it("lets one person sit on several teams inside one company", () => {
    const existing = [{ teamId: "a", enterpriseId: "co" }];
    expect(assertCanJoinTeam({ existing, targetTeamId: "b", targetEnterpriseId: "co" }).ok).toBe(true);
    expect(assertCanJoinTeam({ existing, targetTeamId: "b", targetEnterpriseId: null }).ok).toBe(false);
    expect(assertCanJoinTeam({ existing, targetTeamId: "b", targetEnterpriseId: "other" }).ok).toBe(false);
  });

  it("locks company sign-in to the domain and issuer", () => {
    expect(
      assertCompanySignIn({
        email: "ada@fomrfamr.com",
        domain: "fomrfamr.com",
        ssoIssuer: "https://login.fomrfamr.com",
        identityIssuers: ["https://login.fomrfamr.com"],
      }).ok,
    ).toBe(true);
    expect(
      assertCompanySignIn({
        email: "ada@gmail.com",
        domain: "fomrfamr.com",
        ssoIssuer: null,
        identityIssuers: [],
      }).ok,
    ).toBe(false);
  });

  it("removes, leaves, and hands off a seat", () => {
    expect(assertCanRemoveSeat({ actorRole: "owner", targetRole: "member", actorEmail: "a@x.com", targetEmail: "b@x.com" }).ok).toBe(true);
    expect(assertCanRemoveSeat({ actorRole: "owner", targetRole: "owner", actorEmail: "a@x.com", targetEmail: "a@x.com" }).ok).toBe(false);
    expect(assertCanLeaveTeam({ role: "member" }).ok).toBe(true);
    expect(assertCanLeaveTeam({ role: "owner" }).ok).toBe(false);
    expect(assertCanTransferTeam({ actorRole: "billing", targetStatus: "active" }).ok).toBe(true);
    expect(assertCanTransferTeam({ actorRole: "member", targetStatus: "active" }).ok).toBe(false);
  });

  it("syncs a directory roster and exports the audit", () => {
    const diff = directoryDiff({
      current: [
        { email: "owner@fomrfamr.com", role: "owner", status: "active" },
        { email: "old@fomrfamr.com", role: "member", status: "active" },
      ],
      nextEmails: ["owner@fomrfamr.com", "new@fomrfamr.com"],
      domain: "fomrfamr.com",
    });
    expect(diff.ok && diff.invite).toEqual(["new@fomrfamr.com"]);
    expect(diff.ok && diff.remove).toEqual(["old@fomrfamr.com"]);
    expect(assertEnterprisePool({ reservedPeople: 6, seatCount: 6 }).ok).toBe(false);
    expect(auditCsv([{ createdAt: "2026-10-04", actorId: "u1", action: "team.invite", detail: "ada@fomrfamr.com" }])).toContain(
      "team.invite",
    );
  });
});
