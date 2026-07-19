import { describe, expect, it } from "vitest";
import {
  canAddProject,
  canUseVaultCollaboration,
  totalProjectStorage,
} from "@/lib/billing/plan-gates";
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
  it("blocks free users at 5 vaults", () => {
    const existing = Array.from({ length: planLimits.free.projects }, () => mockProject());
    expect(canAddProject("free", existing)).toBe(false);
  });

  it("allows beta up to 200 vaults and blocks at the cap", () => {
    expect(planLimits.beta.projects).toBe(200);
    const under = Array.from({ length: 199 }, () => mockProject());
    expect(canAddProject("beta", under)).toBe(true);
    const atCap = Array.from({ length: 200 }, () => mockProject());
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

  it("gates vault collaboration off Free and on for paid/staff", () => {
    expect(canUseVaultCollaboration("free")).toBe(false);
    expect(canUseVaultCollaboration("plus")).toBe(true);
    expect(canUseVaultCollaboration("pro")).toBe(true);
    expect(canUseVaultCollaboration("beta")).toBe(true);
    expect(canUseVaultCollaboration("staff")).toBe(true);
  });
});
