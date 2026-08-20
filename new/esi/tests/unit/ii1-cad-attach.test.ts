import { describe, expect, it, vi, beforeEach } from "vitest";
import type { User } from "@supabase/supabase-js";

vi.mock("@/lib/gos/access", () => ({
  requireGosWriteAccess: vi.fn(),
}));

vi.mock("@/lib/db/project-access", () => ({
  canGosSealVault: (role: string) =>
    role === "owner" || role === "maintainer" || role === "contributor",
  getProjectRole: vi.fn(),
}));

vi.mock("@/lib/db/projects", () => ({
  createProject: vi.fn(),
}));

const user = { id: "u1", email: "a@b.com" } as User;

describe("II.I CAD attach access", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
  });

  it("allows paid GOS writers", async () => {
    const { requireGosWriteAccess } = await import("@/lib/gos/access");
    vi.mocked(requireGosWriteAccess).mockResolvedValue({ ok: true, plan: "beta" });
    const { requireIi1CadAttachAccess } = await import("@/lib/ii1/cad-attach");
    const result = await requireIi1CadAttachAccess({ userId: "u1", email: "a@b.com" });
    expect(result).toEqual({ ok: true, plan: "beta" });
  });

  it("blocks unpaid users with a CAD-specific message", async () => {
    const { requireGosWriteAccess } = await import("@/lib/gos/access");
    vi.mocked(requireGosWriteAccess).mockResolvedValue({
      ok: false,
      status: 402,
      code: "gos_paid_required",
      error: "GOS requires a monthly subscription",
    });
    const { requireIi1CadAttachAccess } = await import("@/lib/ii1/cad-attach");
    const result = await requireIi1CadAttachAccess({ userId: "u1", email: "a@b.com" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(402);
      expect(result.error).toMatch(/Image and video II\.I posts are free/);
      expect(result.error).toMatch(/CAD posts and other acting require a paid plan/);
    }
  });

  it("does nothing when CAD is not requested", async () => {
    const { bindIi1CadVault } = await import("@/lib/ii1/cad-attach");
    const result = await bindIi1CadVault({
      user,
      createVault: false,
      caption: "trying",
    });
    expect(result).toEqual({ ok: true });
  });

  it("refuses to create a CAD vault for unpaid users", async () => {
    const { requireGosWriteAccess } = await import("@/lib/gos/access");
    vi.mocked(requireGosWriteAccess).mockResolvedValue({
      ok: false,
      status: 402,
      code: "gos_paid_required",
      error: "GOS requires a monthly subscription",
    });
    const { bindIi1CadVault } = await import("@/lib/ii1/cad-attach");
    const result = await bindIi1CadVault({
      user,
      createVault: true,
      caption: "trying",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(402);
  });

  it("binds an existing writable vault", async () => {
    const { requireGosWriteAccess } = await import("@/lib/gos/access");
    const { getProjectRole } = await import("@/lib/db/project-access");
    vi.mocked(requireGosWriteAccess).mockResolvedValue({ ok: true, plan: "pro" });
    vi.mocked(getProjectRole).mockResolvedValue("owner");
    const { bindIi1CadVault } = await import("@/lib/ii1/cad-attach");
    const projectId = "11111111-1111-4111-8111-111111111111";
    const result = await bindIi1CadVault({
      user,
      projectId,
      createVault: false,
      caption: "trying",
    });
    expect(result).toEqual({ ok: true, projectId });
  });

  it("creates a vault from the post caption when asked", async () => {
    const { requireGosWriteAccess } = await import("@/lib/gos/access");
    const { createProject } = await import("@/lib/db/projects");
    vi.mocked(requireGosWriteAccess).mockResolvedValue({ ok: true, plan: "pro" });
    vi.mocked(createProject).mockResolvedValue({
      project: { id: "22222222-2222-4222-8222-222222222222", title: "trying" },
    } as never);
    const { bindIi1CadVault } = await import("@/lib/ii1/cad-attach");
    const result = await bindIi1CadVault({
      user,
      createVault: true,
      caption: "trying",
    });
    expect(result).toEqual({
      ok: true,
      projectId: "22222222-2222-4222-8222-222222222222",
    });
  });

  it("keeps image and video posts free", async () => {
    const { ii1CreateNeedsPaidPlan } = await import("@/lib/ii1/cad-attach");
    expect(ii1CreateNeedsPaidPlan({ kind: "media" })).toBe(false);
    expect(ii1CreateNeedsPaidPlan({ kind: "media", createVault: false })).toBe(false);
  });

  it("requires paid for CAD, live, behind, and project posts", async () => {
    const { ii1CreateNeedsPaidPlan } = await import("@/lib/ii1/cad-attach");
    expect(ii1CreateNeedsPaidPlan({ kind: "media", createVault: true })).toBe(true);
    expect(
      ii1CreateNeedsPaidPlan({
        kind: "media",
        projectId: "11111111-1111-4111-8111-111111111111",
      }),
    ).toBe(true);
    expect(ii1CreateNeedsPaidPlan({ kind: "live" })).toBe(true);
    expect(ii1CreateNeedsPaidPlan({ kind: "behind" })).toBe(true);
    expect(ii1CreateNeedsPaidPlan({ kind: "project" })).toBe(true);
  });
});
