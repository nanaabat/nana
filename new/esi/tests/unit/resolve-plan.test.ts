import { describe, expect, it } from "vitest";
import {
  canAddProject,
  canUseVaultCollaboration,
  totalProjectStorage,
} from "@/lib/billing/plan-gates";
import { doodInstallerProducts } from "@/lib/billing/plan-model-access";
import { planSlugFromProduct, proBetaProductForGosOnlySeat } from "@/lib/billing/resolve-plan";
import { isVolunteerEngineerProduct } from "@/lib/billing/volunteer-engineer";
import { planLimits, planStorageBytes } from "@/lib/constants/plans";
import type { ProjectWithMeta } from "@/types/project";

function mockProject(storage = 0): ProjectWithMeta {
  return {
    id: "p1",
    owner_id: "u1",
    title: "Test",
    description: null,
    visibility: "private",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    slug: "test",
    owner_slug: "user",
    license: null,
    readme: null,
    template_key: null,
    last_state_at: null,
    state_count: 0,
    storage_bytes: storage,
    fork_parent_id: null,
    star_count: 0,
    public_page_visits: 0,
    fork_count: 0,
  };
}

describe("resolve-plan limits", () => {
  it("moves a complimentary Pro seat onto Pro Beta", () => {
    expect(proBetaProductForGosOnlySeat("pro")).toBe("pro-beta");
    expect(proBetaProductForGosOnlySeat("gos")).toBe("pro-beta");
    expect(proBetaProductForGosOnlySeat("gos_core")).toBe("pro-beta");
    expect(proBetaProductForGosOnlySeat("pro-beta")).toBeNull();
    expect(proBetaProductForGosOnlySeat("pro_beta")).toBeNull();
    expect(planSlugFromProduct("pro-beta")).toBe("beta");
    expect(doodInstallerProducts("beta", "pro-beta", [])).toEqual(["echo"]);
    expect(doodInstallerProducts("pro", "pro", ["echo"])).toEqual([]);
    expect(planSlugFromProduct("pro_beta")).toBe("beta");
  });

  it("maps volunteer_engineer to Pro Beta caps", () => {
    expect(planSlugFromProduct("volunteer_engineer")).toBe("beta");
    expect(isVolunteerEngineerProduct("volunteer_engineer")).toBe(true);
    expect(isVolunteerEngineerProduct("pro-beta")).toBe(false);
  });

  it("maps a Doud Campus seat to Pro Beta caps", () => {
    expect(planSlugFromProduct("doud_campus_student")).toBe("beta");
  });

  it("blocks free users at 5 vaults", () => {
    const existing = Array.from({ length: planLimits.free.projects }, () => mockProject());
    expect(canAddProject("free", existing)).toBe(false);
  });

  it("allows Pro Beta up to its vault cap and blocks at the cap", () => {
    const cap = planLimits.beta.projects;
    expect(cap).toBe(100);
    const under = Array.from({ length: cap - 1 }, () => mockProject());
    expect(canAddProject("beta", under)).toBe(true);
    const atCap = Array.from({ length: cap }, () => mockProject());
    expect(canAddProject("beta", atCap)).toBe(false);
  });

  it("allows staff with no vault or storage cap", () => {
    const existing = Array.from({ length: 5 }, () => mockProject());
    expect(canAddProject("staff", existing)).toBe(true);
    const many = Array.from({ length: 500 }, () => mockProject());
    expect(canAddProject("staff", many)).toBe(true);
    const hugeStorage = [mockProject(planStorageBytes.staff)];
    expect(canAddProject("staff", hugeStorage)).toBe(true);
  });

  it("blocks when storage quota exceeded", () => {
    const cap = planStorageBytes.free;
    const existing = [mockProject(cap)];
    expect(canAddProject("free", existing)).toBe(false);
    expect(totalProjectStorage(existing)).toBe(cap);
  });

  it("gates vault collaboration off Free/Pro and on for model tiers/staff", () => {
    expect(canUseVaultCollaboration("free")).toBe(false);
    expect(canUseVaultCollaboration("pro")).toBe(false);
    expect(canUseVaultCollaboration("beta")).toBe(true);
    expect(canUseVaultCollaboration("pro_plus")).toBe(true);
    expect(canUseVaultCollaboration("plus")).toBe(true);
    expect(canUseVaultCollaboration("staff")).toBe(true);
  });
});
