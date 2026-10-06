import { describe, expect, it, vi, beforeEach } from "vitest";

const mockAdminFrom = vi.fn();
const mockServerFrom = vi.fn();
const mockCreateProject = vi.fn();
const mockGetProjectRole = vi.fn();
const mockListDeviceLeaseUserIds = vi.fn();

vi.mock("@/lib/db/service-role", () => ({
  createSupabaseServiceRoleClient: () => ({
    from: mockAdminFrom,
  }),
}));

vi.mock("@/lib/db/server", () => ({
  createSupabaseServerClient: async () => ({
    from: mockServerFrom,
  }),
}));

vi.mock("@/lib/db/projects", () => ({
  createProject: (...args: unknown[]) => mockCreateProject(...args),
}));

vi.mock("@/lib/billing/resolve-plan", () => ({
  resolvePlanForUser: vi.fn(),
  projectLimitMessage: () => "limit",
}));

vi.mock("@/lib/db/ooo-chronicle", () => ({
  ensureProjectGenesisEvent: vi.fn(),
}));

vi.mock("@/lib/db/project-access", () => ({
  getProjectRole: (...args: unknown[]) => mockGetProjectRole(...args),
}));

vi.mock("@/lib/db/link-account", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/db/link-account")>();
  return {
    ...actual,
    listDeviceLeaseUserIds: (...args: unknown[]) => mockListDeviceLeaseUserIds(...args),
  };
});

function chain(result: { data: unknown; error: unknown }) {
  const self: {
    select: () => typeof self;
    eq: () => typeof self;
    maybeSingle: () => Promise<{ data: unknown; error: unknown }>;
    insert: () => Promise<{ error: unknown }>;
    update: () => typeof self;
  } = {
    select: () => self,
    eq: () => self,
    maybeSingle: () => Promise.resolve(result),
    insert: () => Promise.resolve({ error: null }),
    update: () => self,
  };
  return self;
}

describe("linkVaultToEsiProject", () => {
  beforeEach(() => {
    mockAdminFrom.mockReset();
    mockServerFrom.mockReset();
    mockCreateProject.mockReset();
    mockGetProjectRole.mockReset();
    mockListDeviceLeaseUserIds.mockReset();
    vi.resetModules();
  });

  it("reuses canonical link from createProject instead of double-inserting", async () => {
    mockAdminFrom.mockImplementation((table: string) => {
      if (table === "ooo_vault_links") {
        return {
          select: () => ({
            eq: (col: string) => ({
              maybeSingle: () =>
                Promise.resolve({
                  data:
                    col === "esi_project_id"
                      ? {
                          vault_id: "proj_core",
                          esi_project_id: "esi-1",
                          owner_id: "user-1",
                          fork_parent_vault_id: null,
                        }
                      : null,
                  error: null,
                }),
            }),
          }),
          insert: vi.fn(() => Promise.resolve({ error: null })),
        };
      }
      if (table === "projects") {
        return chain({ data: { title: "LAND" }, error: null });
      }
      return chain({ data: null, error: null });
    });

    mockCreateProject.mockResolvedValue({
      project: { id: "esi-1", owner_id: "user-1", title: "LAND" },
    });

    const { linkVaultToEsiProject } = await import("@/lib/db/ooo-vault-links");
    const link = await linkVaultToEsiProject(
      { id: "user-1", email: "n@tryesi.com" } as never,
      { vault_id: "proj_core", title: "LAND.3dm" },
    );

    expect(mockCreateProject).toHaveBeenCalledWith(
      expect.objectContaining({ id: "user-1" }),
      expect.objectContaining({
        serviceRole: true,
        canonicalVaultId: "proj_core",
      }),
    );
    expect(link.vault_id).toBe("proj_core");
    expect(link.esi_project_id).toBe("esi-1");
    const linkTable = mockAdminFrom.mock.results
      .map((r) => r.value)
      .find((v) => v && typeof v.insert === "function");
    expect(linkTable?.insert).not.toHaveBeenCalled();
  });

  it("returns the existing link for a collaborator without stealing ownership", async () => {
    mockAdminFrom.mockImplementation((table: string) => {
      if (table === "ooo_vault_links") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: () =>
                Promise.resolve({
                  data: {
                    vault_id: "proj_shared",
                    esi_project_id: "esi-shared",
                    owner_id: "owner-1",
                    fork_parent_vault_id: null,
                  },
                  error: null,
                }),
            }),
          }),
          update: vi.fn(() => ({
            eq: () => Promise.resolve({ error: null }),
          })),
        };
      }
      return chain({ data: null, error: null });
    });
    mockGetProjectRole.mockResolvedValue("contributor");

    const { linkVaultToEsiProject } = await import("@/lib/db/ooo-vault-links");
    const link = await linkVaultToEsiProject(
      { id: "collab-1", email: "c@tryesi.com" } as never,
      { vault_id: "proj_shared", title: "Team.3dm" },
    );

    expect(link.esi_project_id).toBe("esi-shared");
    expect(link.owner_id).toBe("owner-1");
    expect(link.membership_role).toBe("contributor");
    expect(mockCreateProject).not.toHaveBeenCalled();
    expect(mockGetProjectRole).toHaveBeenCalledWith("esi-shared", "collab-1");
  });

  it("rejects a stranger when the vault is already linked", async () => {
    mockAdminFrom.mockImplementation((table: string) => {
      if (table === "ooo_vault_links") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: () =>
                Promise.resolve({
                  data: {
                    vault_id: "proj_owned",
                    esi_project_id: "esi-owned",
                    owner_id: "owner-1",
                    fork_parent_vault_id: null,
                  },
                  error: null,
                }),
            }),
          }),
        };
      }
      return chain({ data: null, error: null });
    });
    mockGetProjectRole.mockResolvedValue("none");
    mockListDeviceLeaseUserIds.mockResolvedValue([]);

    const { linkVaultToEsiProject } = await import("@/lib/db/ooo-vault-links");
    await expect(
      linkVaultToEsiProject(
        { id: "stranger-1", email: "x@tryesi.com" } as never,
        { vault_id: "proj_owned" },
      ),
    ).rejects.toThrow(/Vault linked to another account/);
    expect(mockCreateProject).not.toHaveBeenCalled();
  });
});
