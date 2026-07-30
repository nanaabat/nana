import { describe, expect, it } from "vitest";
import {
  canChangeVaultSettings,
  canDeleteVault,
  canManageCollaborators,
  canReadProject,
  canUseVaultChat,
  partitionVaultMembership,
  type ProjectRole,
} from "@/lib/projects/vault-membership";

const roles: ProjectRole[] = ["owner", "maintainer", "contributor", "reviewer", "viewer", "none"];

describe("project-access capabilities", () => {
  it("lets owner and maintainer manage collaborators", () => {
    expect(canManageCollaborators("owner")).toBe(true);
    expect(canManageCollaborators("maintainer")).toBe(true);
    for (const role of ["contributor", "reviewer", "viewer", "none"] as ProjectRole[]) {
      expect(canManageCollaborators(role)).toBe(false);
    }
  });

  it("restricts vault settings and delete to owner", () => {
    for (const role of roles) {
      expect(canChangeVaultSettings(role)).toBe(role === "owner");
      expect(canDeleteVault(role)).toBe(role === "owner");
    }
  });

  it("treats every non-none role as readable", () => {
    for (const role of roles) {
      expect(canReadProject(role)).toBe(role !== "none");
    }
  });

  it("lets every vault member use team chat", () => {
    for (const role of roles) {
      expect(canUseVaultChat(role)).toBe(role !== "none");
    }
  });

  it("partitions owned vs shared vaults", () => {
    const { owned, shared } = partitionVaultMembership([
      { id: "a", membership_role: "owner" },
      { id: "b", membership_role: "contributor" },
      { id: "c", membership_role: "viewer" },
      { id: "d" },
    ]);
    expect(owned.map((p) => p.id)).toEqual(["a", "d"]);
    expect(shared.map((p) => p.id)).toEqual(["b", "c"]);
  });
});

