import { describe, expect, it } from "vitest";
import { canSetMain, canWriteTimeline, type MistVaultRole } from "@/lib/ooo/core-token";
import { hasReachedCollaboratorCap, canUseVaultCollaboration } from "@/lib/billing/plan-gates";
import type { PlanSlug } from "@/types/user";

describe("Mist timeline ACL", () => {
  const roles: Array<MistVaultRole | undefined> = [
    "owner",
    "maintainer",
    "contributor",
    "reviewer",
    "viewer",
    undefined,
  ];

  it("blocks viewer/reviewer from any timeline write", () => {
    for (const role of ["viewer", "reviewer", undefined] as const) {
      expect(canWriteTimeline(role, "tl_main")).toBe(false);
      expect(canWriteTimeline(role, "tl_branch")).toBe(false);
    }
  });

  it("lets owner/maintainer write main and branches", () => {
    for (const role of ["owner", "maintainer"] as MistVaultRole[]) {
      expect(canWriteTimeline(role, "tl_main")).toBe(true);
      expect(canWriteTimeline(role, "tl_study")).toBe(true);
      expect(canSetMain(role)).toBe(true);
    }
  });

  it("lets contributor write branches but not main or set main", () => {
    expect(canWriteTimeline("contributor", "tl_main")).toBe(false);
    expect(canWriteTimeline("contributor", "tl_study")).toBe(true);
    expect(canSetMain("contributor")).toBe(false);
  });

  it("only owner/maintainer can set main", () => {
    for (const role of roles) {
      const expected = role === "owner" || role === "maintainer";
      expect(canSetMain(role)).toBe(expected);
    }
  });
});

describe("collaborator seat caps", () => {
  const cases: Array<[PlanSlug, number, boolean, boolean]> = [
    ["free", 0, true, false],
    ["pro", 0, true, false],
    ["pro_plus", 4, false, true],
    ["pro_plus", 5, true, true],
    ["plus", 15, true, true],
    ["beta", 99, false, true],
    ["beta", 100, true, true],
    ["staff", 10_000, false, true],
  ];

  for (const [plan, seats, reached, canUse] of cases) {
    it(`${plan} seats=${seats} reached=${reached}`, () => {
      expect(hasReachedCollaboratorCap(plan, seats)).toBe(reached);
      expect(canUseVaultCollaboration(plan)).toBe(canUse);
    });
  }
});
