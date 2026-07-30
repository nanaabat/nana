import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  canUserForkProject,
  canUserForkProjectForViewer,
  loadForkParentProject,
  projectHasForkableExploreShare,
} from "@/lib/db/projects";

const mockAdmin = vi.fn();
const mockServer = vi.fn();
const mockGetViewerEdgeState = vi.fn();

vi.mock("@/lib/db/service-role", () => ({
  createSupabaseServiceRoleClient: () => mockAdmin(),
}));

vi.mock("@/lib/db/server", () => ({
  createSupabaseServerClient: () => mockServer(),
}));

vi.mock("@/lib/db/social-edges", () => ({
  getViewerEdgeState: (...args: unknown[]) => mockGetViewerEdgeState(...args),
}));

function chain(result: { data: unknown; error: unknown }) {
  const self = {
    select: () => self,
    eq: () => self,
    in: () => self,
    limit: () => Promise.resolve(result),
    maybeSingle: () => Promise.resolve(result),
  };
  return self;
}

describe("loadForkParentProject", () => {
  beforeEach(() => {
    mockAdmin.mockReset();
    mockServer.mockReset();
  });

  it("reads public parent via service role for a different account", async () => {
    const parent = {
      id: "parent-1",
      owner_id: "owner-a",
      visibility: "public",
      title: "Public vault",
      license: "cc-by-4.0",
      slug: "public-vault",
      owner_slug: "owner-a",
    };
    mockAdmin.mockReturnValue({
      from: () => chain({ data: parent, error: null }),
    });

    await expect(loadForkParentProject("parent-1")).resolves.toEqual(parent);
    expect(mockServer).not.toHaveBeenCalled();
  });

  it("falls back to user client when service role is unavailable", async () => {
    mockAdmin.mockReturnValue(null);
    const parent = {
      id: "parent-2",
      owner_id: "owner-b",
      visibility: "unlisted",
      title: "Unlisted",
      license: null,
      slug: "unlisted",
      owner_slug: "owner-b",
    };
    mockServer.mockResolvedValue({
      from: () => chain({ data: parent, error: null }),
    });

    await expect(loadForkParentProject("parent-2")).resolves.toEqual(parent);
  });

  it("returns null when the vault does not exist", async () => {
    mockAdmin.mockReturnValue({
      from: () => chain({ data: null, error: null }),
    });

    await expect(loadForkParentProject("missing")).resolves.toBeNull();
  });
});

describe("canUserForkProject", () => {
  it("allows public and unlisted vaults for non-owners", () => {
    expect(
      canUserForkProject(
        { owner_id: "a", visibility: "public" },
        "b",
        "none",
      ),
    ).toBe(true);
    expect(
      canUserForkProject(
        { owner_id: "a", visibility: "unlisted" },
        "b",
        "none",
      ),
    ).toBe(true);
  });

  it("denies private vaults without a collaborator role", () => {
    expect(
      canUserForkProject(
        { owner_id: "a", visibility: "private" },
        "b",
        "none",
      ),
    ).toBe(false);
    expect(
      canUserForkProject(
        { owner_id: "a", visibility: "private" },
        "b",
        "contributor",
      ),
    ).toBe(true);
  });
});

describe("projectHasForkableExploreShare / canUserForkProjectForViewer", () => {
  beforeEach(() => {
    mockAdmin.mockReset();
    mockGetViewerEdgeState.mockReset();
  });

  it("allows private vault when a public Explore moment links it", async () => {
    mockAdmin.mockReturnValue({
      from: () =>
        chain({
          data: [{ user_id: "owner-a", visibility: "public" }],
          error: null,
        }),
    });

    await expect(projectHasForkableExploreShare("parent-1", "viewer-b")).resolves.toBe(
      true,
    );
    await expect(
      canUserForkProjectForViewer(
        { id: "parent-1", owner_id: "owner-a", visibility: "private" },
        "viewer-b",
        "none",
      ),
    ).resolves.toBe(true);
  });

  it("denies private vault with no Explore share", async () => {
    mockAdmin.mockReturnValue({
      from: () => chain({ data: [], error: null }),
    });

    await expect(projectHasForkableExploreShare("parent-1", "viewer-b")).resolves.toBe(
      false,
    );
    await expect(
      canUserForkProjectForViewer(
        { id: "parent-1", owner_id: "owner-a", visibility: "private" },
        "viewer-b",
        "none",
      ),
    ).resolves.toBe(false);
  });

  it("denies followers-only share for a non-follower", async () => {
    mockAdmin.mockReturnValue({
      from: () =>
        chain({
          data: [{ user_id: "owner-a", visibility: "followers" }],
          error: null,
        }),
    });
    mockGetViewerEdgeState.mockResolvedValue({ following: false, stance: null });

    await expect(projectHasForkableExploreShare("parent-1", "stranger")).resolves.toBe(
      false,
    );
  });

  it("allows followers-only share for a follower", async () => {
    mockAdmin.mockReturnValue({
      from: () =>
        chain({
          data: [{ user_id: "owner-a", visibility: "followers" }],
          error: null,
        }),
    });
    mockGetViewerEdgeState.mockResolvedValue({ following: true, stance: null });

    await expect(projectHasForkableExploreShare("parent-1", "follower")).resolves.toBe(
      true,
    );
  });

  it("still allows public vault without Explore share", async () => {
    mockAdmin.mockReturnValue({
      from: () => chain({ data: [], error: null }),
    });

    await expect(
      canUserForkProjectForViewer(
        { id: "parent-1", owner_id: "owner-a", visibility: "public" },
        "viewer-b",
        "none",
      ),
    ).resolves.toBe(true);
  });
});
