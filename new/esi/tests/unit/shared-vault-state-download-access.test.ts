import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { canReadProject } from "@/lib/projects/vault-membership";
import type { ProjectRole } from "@/lib/db/project-access-types";

/**
 * LAW: when a vault is shared, members must be able to Download and Open the sheet.
 * Download route must use membership-aware state load (not owner-only getProjectById).
 */
describe("shared vault Download / Open access", () => {
  it("every collaborator role can read the vault (Download + Open)", () => {
    const roles: ProjectRole[] = [
      "owner",
      "maintainer",
      "contributor",
      "reviewer",
      "viewer",
    ];
    for (const role of roles) {
      expect(canReadProject(role)).toBe(true);
    }
    expect(canReadProject("none")).toBe(false);
  });

  it("state download API uses getStateByIdForMember (not owner-only getProjectById)", () => {
    const src = readFileSync(
      join(process.cwd(), "app/api/states/[id]/download/route.ts"),
      "utf8",
    );
    expect(src).toContain("getStateByIdForMember");
    expect(src).not.toContain("getProjectById");
    expect(src).toMatch(/LAW:\s*any vault member/i);
  });

  it("states list API uses getProjectForMember for shared vaults", () => {
    const src = readFileSync(
      join(process.cwd(), "app/api/projects/[id]/states/route.ts"),
      "utf8",
    );
    expect(src).toContain("getProjectForMember");
  });

  it("CAS complete allows vault members who can open PRs, not owner-only", () => {
    const src = readFileSync(join(process.cwd(), "app/api/cas/complete/route.ts"), "utf8");
    expect(src).toContain("getProjectRole");
    expect(src).toContain("canOpenPr");
    expect(src).not.toContain("getProjectById");
  });

  it("vault-package API is member-readable (Download vault)", () => {
    const src = readFileSync(
      join(process.cwd(), "app/api/projects/[id]/vault-package/route.ts"),
      "utf8",
    );
    expect(src).toContain("buildVaultPackageManifest");
    expect(src).toMatch(/any vault member/i);
  });

  it("web Download vault saves the vault bind sidecar for any member", () => {
    const src = readFileSync(
      join(process.cwd(), "lib/ooo/chronicle-exact-download.ts"),
      "utf8",
    );
    expect(src).toContain("downloadVaultPackage");
    expect(src).toContain("vault_bind");
    expect(src).toContain(".ooo.json");
    expect(src).toContain("Keep the .ooo.json beside the CAD file");
  });

  it("moment media GET resolves batch-folder keys by stored ref", () => {
    const src = readFileSync(join(process.cwd(), "app/api/moments/media/route.ts"), "utf8");
    expect(src).toContain("resolveMomentForMediaAccess");
    expect(src).toContain("mediaUrlCandidates");
  });
});
