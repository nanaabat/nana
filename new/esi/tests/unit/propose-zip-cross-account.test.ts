import { beforeEach, describe, expect, it, vi } from "vitest";
import { proposeZip } from "@/lib/db/zips";

const getProjectById = vi.fn();
const loadForkParentProject = vi.fn();
const getProjectRole = vi.fn();
const getVaultLinkByProjectId = vi.fn();
const createSupabaseServiceRoleClient = vi.fn();
const resolveOooCoreEndpoint = vi.fn(() => null);
const mintOooCoreToken = vi.fn(() => null);

vi.mock("@/lib/db/projects", () => ({
  getProjectById: (...args: unknown[]) => getProjectById(...args),
  loadForkParentProject: (...args: unknown[]) => loadForkParentProject(...args),
}));

vi.mock("@/lib/db/project-access", () => ({
  getProjectRole: (...args: unknown[]) => getProjectRole(...args),
}));

vi.mock("@/lib/db/ooo-vault-links", () => ({
  getVaultLinkByProjectId: (...args: unknown[]) => getVaultLinkByProjectId(...args),
}));

vi.mock("@/lib/db/service-role", () => ({
  createSupabaseServiceRoleClient: () => createSupabaseServiceRoleClient(),
}));

vi.mock("@/lib/ooo/session", () => ({
  resolveOooCoreEndpoint: () => resolveOooCoreEndpoint(),
}));

vi.mock("@/lib/ooo/core-token", () => ({
  mintOooCoreToken: (...args: unknown[]) => mintOooCoreToken(...args),
}));

function openZipNoneChain() {
  const self = {
    select: () => self,
    eq: () => self,
    order: () => self,
    limit: () => self,
    maybeSingle: () => Promise.resolve({ data: null, error: null }),
  };
  return self;
}

function insertChain(result: { data: unknown; error: unknown }) {
  const self = {
    insert: () => self,
    select: () => self,
    single: () => Promise.resolve(result),
  };
  return self;
}

describe("proposeZip cross-account", () => {
  beforeEach(() => {
    getProjectById.mockReset();
    loadForkParentProject.mockReset();
    getProjectRole.mockReset();
    getVaultLinkByProjectId.mockReset();
    createSupabaseServiceRoleClient.mockReset();
    resolveOooCoreEndpoint.mockReturnValue(null);
  });

  it("loads parent via service-role helper when forker does not own parent", async () => {
    getProjectById.mockResolvedValue({
      id: "child-1",
      title: "My fork",
      fork_parent_id: "parent-1",
      owner_id: "user-b",
    });
    getProjectRole.mockResolvedValue("owner");
    loadForkParentProject.mockResolvedValue({
      id: "parent-1",
      owner_id: "user-a",
      visibility: "public",
      title: "Public vault",
      license: null,
      slug: "public-vault",
      owner_slug: "user-a",
    });
    getVaultLinkByProjectId.mockResolvedValue(null);

    const inserted = {
      id: "zip-1",
      child_project_id: "child-1",
      parent_project_id: "parent-1",
      proposed_by: "user-b",
      status: "open",
      title: "Zip to My fork",
      note: null,
      child_vault_id: null,
      parent_vault_id: null,
      core_zip_id: null,
      child_head_record_id: null,
      parent_base_record_id: null,
      result_tip_state_id: null,
      created_at: "2026-07-20T00:00:00.000Z",
      resolved_at: null,
      resolved_by: null,
    };
    let zipFromCalls = 0;
    createSupabaseServiceRoleClient.mockReturnValue({
      from: (table: string) => {
        expect(table).toBe("esi_zip_requests");
        zipFromCalls += 1;
        if (zipFromCalls === 1) return openZipNoneChain();
        return insertChain({ data: inserted, error: null });
      },
    });

    const result = await proposeZip({
      userId: "user-b",
      childProjectId: "child-1",
      title: "Zip to My fork",
    });

    expect(loadForkParentProject).toHaveBeenCalledWith("parent-1");
    expect(getProjectById).toHaveBeenCalledWith("child-1", "user-b");
    expect(getProjectById).not.toHaveBeenCalledWith("parent-1", "user-b");
    expect(result.error).toBeUndefined();
    expect(result.zip?.id).toBe("zip-1");
    expect(result.zip?.parent_title).toBe("Public vault");
  });

  it("returns Parent vault not found when parent is missing", async () => {
    getProjectById.mockResolvedValue({
      id: "child-1",
      title: "My fork",
      fork_parent_id: "missing-parent",
      owner_id: "user-b",
    });
    getProjectRole.mockResolvedValue("owner");
    loadForkParentProject.mockResolvedValue(null);
    createSupabaseServiceRoleClient.mockReturnValue({
      from: () => openZipNoneChain(),
    });

    const result = await proposeZip({
      userId: "user-b",
      childProjectId: "child-1",
    });

    expect(result).toEqual({ error: "Parent vault not found" });
  });
});
