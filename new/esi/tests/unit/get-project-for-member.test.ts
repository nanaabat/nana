import { beforeEach, describe, expect, it, vi } from "vitest";

const getProjectRole = vi.fn();
const mockSessionFrom = vi.fn();
const mockAdminFrom = vi.fn();

vi.mock("@/lib/db/project-access", async () => {
  const real = await vi.importActual<typeof import("@/lib/db/project-access")>(
    "@/lib/db/project-access"
  );
  return {
    ...real,
    getProjectRole: (...args: unknown[]) => getProjectRole(...args),
  };
});

vi.mock("@/lib/db/server", () => ({
  createSupabaseServerClient: async () => ({
    from: (...args: unknown[]) => mockSessionFrom(...args),
  }),
}));

vi.mock("@/lib/db/service-role", () => ({
  createSupabaseServiceRoleClient: () => ({
    from: (...args: unknown[]) => mockAdminFrom(...args),
  }),
}));

import { getProjectForMember } from "@/lib/db/projects";

const projectRow = {
  id: "proj-shared",
  owner_id: "owner-1",
  title: "Shared Vault",
  description: null,
  visibility: "private",
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-02T00:00:00Z",
  slug: "shared-vault",
  owner_slug: "owner",
  license: null,
  readme: null,
  template_key: null,
  last_state_at: null,
  state_count: 0,
  storage_bytes: 0,
  fork_parent_id: null,
  star_count: 0,
  public_page_visits: 0,
  fork_count: 0,
};

function projectsQuery(clientFrom: ReturnType<typeof vi.fn>, row: unknown | null) {
  clientFrom.mockImplementation((table: string) => {
    if (table === "projects") {
      const result = {
        data: row,
        error: row ? null : { message: "not found" },
      };
      const terminal = {
        maybeSingle: async () => result,
        single: async () => result,
        eq: () => terminal,
      };
      return {
        select: () => ({
          eq: () => terminal,
          in: async () => ({ data: row ? [row] : [], error: null }),
        }),
      };
    }
    if (table === "project_stars" || table === "project_watch_subscriptions") {
      const terminal = {
        maybeSingle: async () => ({ data: null, error: null }),
        in: async () => ({ data: [], error: null }),
        eq: () => terminal,
      };
      return {
        select: () => ({
          eq: () => terminal,
          in: async () => ({ data: [], error: null }),
        }),
      };
    }
    return {
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: null, error: null }),
          in: async () => ({ data: [], error: null }),
        }),
      }),
    };
  });
}

describe("getProjectForMember", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSessionFrom.mockReset();
    mockAdminFrom.mockReset();
  });

  it("returns null for non-members", async () => {
    getProjectRole.mockResolvedValue("none");
    await expect(getProjectForMember("proj-shared", "user-x")).resolves.toBeNull();
  });

  it("loads private shared vault for collaborator via service-role fallback", async () => {
    getProjectRole.mockResolvedValue("contributor");
    // Session RLS blocks private row
    projectsQuery(mockSessionFrom, null);
    projectsQuery(mockAdminFrom, projectRow);

    const project = await getProjectForMember("proj-shared", "collab-1");
    expect(project).not.toBeNull();
    expect(project?.id).toBe("proj-shared");
    expect(project?.title).toBe("Shared Vault");
    expect(project?.membership_role).toBe("contributor");
    expect(mockAdminFrom).toHaveBeenCalled();
  });

  it("loads owned vault with membership_role owner", async () => {
    getProjectRole.mockResolvedValue("owner");
    const owned = { ...projectRow, owner_id: "owner-1" };
    // Owner path prefers service role (CAD lease / anon cookie safe), then session enrich.
    projectsQuery(mockAdminFrom, owned);
    projectsQuery(mockSessionFrom, owned);

    const project = await getProjectForMember("proj-shared", "owner-1");
    expect(project?.membership_role).toBe("owner");
    expect(project?.title).toBe("Shared Vault");
    expect(mockAdminFrom).toHaveBeenCalled();
  });
});
