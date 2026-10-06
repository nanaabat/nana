import { beforeEach, describe, expect, it, vi } from "vitest";

const getCurrentUser = vi.fn();
const getProjectRole = vi.fn();
const listPendingVaultInvites = vi.fn(async () => []);
const createPendingVaultInvite = vi.fn();
const upsertProjectCollaborator = vi.fn();
const resolvePlanForUser = vi.fn(async () => "beta" as const);
const getProfileByUserId = vi.fn(async () => null);
const getProfileByHandleAny = vi.fn(async () => null);
const findAuthUserIdByEmail = vi.fn(async () => null);
const buildVaultFirstClonePackage = vi.fn(async () => ({
  project_id: "p1",
  title: "V",
  role: "contributor" as const,
  vault_id: null,
  esi_project_url: "https://esi.test/projects/p1",
  vault_bind: null,
  working_branch: "@member",
  open_paths: { web_project: "/projects/p1", web_time_machine: "/projects/p1" },
  tips: { desk: "", echo: "", gos: "" },
}));

const mockFrom = vi.fn();

vi.mock("@/lib/auth/session", () => ({ getCurrentUser: () => getCurrentUser() }));
vi.mock("@/lib/db/project-access", async () => {
  const real = await vi.importActual<typeof import("@/lib/db/project-access")>(
    "@/lib/db/project-access"
  );
  return {
    ...real,
    getProjectRole: (...args: unknown[]) => getProjectRole(...args),
  };
});
vi.mock("@/lib/db/vault-collaborator-invites", async () => {
  const real = await vi.importActual<typeof import("@/lib/db/vault-collaborator-invites")>(
    "@/lib/db/vault-collaborator-invites"
  );
  return {
    ...real,
    listPendingVaultInvites: (...args: unknown[]) => listPendingVaultInvites(...args),
    createPendingVaultInvite: (...args: unknown[]) => createPendingVaultInvite(...args),
    upsertProjectCollaborator: (...args: unknown[]) => upsertProjectCollaborator(...args),
    findAuthUserIdByEmail: (...args: unknown[]) => findAuthUserIdByEmail(...args),
    buildVaultFirstClonePackage: (...args: unknown[]) => buildVaultFirstClonePackage(...args),
  };
});
vi.mock("@/lib/billing/resolve-plan", async () => {
  const real = await vi.importActual<typeof import("@/lib/billing/resolve-plan")>(
    "@/lib/billing/resolve-plan"
  );
  return {
    ...real,
    resolvePlanForUser: (...args: unknown[]) => resolvePlanForUser(...args),
  };
});
vi.mock("@/lib/db/profiles", () => ({
  getProfileByUserId: (...args: unknown[]) => getProfileByUserId(...args),
  getProfileByHandleAny: (...args: unknown[]) => getProfileByHandleAny(...args),
}));
vi.mock("@/lib/db/service-role", () => ({
  createSupabaseServiceRoleClient: () => ({
    from: (...args: unknown[]) => mockFrom(...args),
    auth: { admin: { getUserById: async () => ({ data: { user: { email: "owner@esi.test" } } }) } },
  }),
}));
vi.mock("@/lib/db/server", () => ({
  createSupabaseServerClient: async () => ({
    from: (...args: unknown[]) => mockFrom(...args),
  }),
}));
vi.mock("@/lib/email/send-vault-collaborator-invite-email", () => ({
  sendVaultCollaboratorInviteEmail: vi.fn(async () => undefined),
}));
vi.mock("@/lib/db/ooo-vault-links", () => ({
  getVaultLinkByProjectId: vi.fn(async () => null),
}));
vi.mock("@/lib/ooo/mist-eject", () => ({
  ejectMistLiveSeats: vi.fn(async () => ({ ok: true, ejected_sessions: 0 })),
}));
vi.mock("next/server", async () => {
  const actual = await vi.importActual<typeof import("next/server")>("next/server");
  return {
    ...actual,
    after: (fn: () => unknown) => {
      void fn();
    },
  };
});

import { GET, POST } from "@/app/api/projects/[id]/collaborators/route";
import { DELETE, PATCH } from "@/app/api/projects/[id]/collaborators/[userId]/route";

describe("collaborators API authz", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getCurrentUser.mockResolvedValue({ id: "u1", email: "u1@esi.test" });
    resolvePlanForUser.mockResolvedValue("beta");
    mockFrom.mockImplementation((table: string) => {
      if (table === "projects") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: { title: "Vault", owner_id: "owner-1" },
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === "project_collaborators") {
        const selectTerminal: Record<string, unknown> = {
          order: async () => ({ data: [], error: null }),
          maybeSingle: async () => ({ data: { id: "row-1" }, error: null }),
          eq: () => selectTerminal,
        };
        return {
          select: () => ({
            eq: () => selectTerminal,
          }),
          update: () => ({
            eq: () => ({
              eq: async () => ({ error: null }),
            }),
          }),
          delete: () => ({
            eq: () => ({
              eq: async () => ({ error: null }),
            }),
          }),
          upsert: async () => ({ error: null }),
        };
      }
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: null, error: null }),
          }),
        }),
      };
    });
  });

  it("GET 404s for non-members", async () => {
    getProjectRole.mockResolvedValue("none");
    const res = await GET(new Request("http://esi.test"), {
      params: Promise.resolve({ id: "p1" }),
    });
    expect(res.status).toBe(404);
  });

  it("GET returns can_manage for maintainer", async () => {
    getProjectRole.mockResolvedValue("maintainer");
    const res = await GET(new Request("http://esi.test"), {
      params: Promise.resolve({ id: "p1" }),
    });
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.can_manage).toBe(true);
    expect(json.role).toBe("maintainer");
  });

  it("POST forbids contributors from inviting", async () => {
    getProjectRole.mockResolvedValue("contributor");
    const res = await POST(
      new Request("http://esi.test", {
        method: "POST",
        body: JSON.stringify({ query: "a@b.com", role: "viewer" }),
      }),
      { params: Promise.resolve({ id: "p1" }) }
    );
    expect(res.status).toBe(403);
  });

  it("POST allows maintainer to email-invite", async () => {
    getProjectRole.mockResolvedValue("maintainer");
    createPendingVaultInvite.mockResolvedValue({
      invite: {
        id: "inv-1",
        email: "a@b.com",
        role: "viewer",
        expires_at: new Date().toISOString(),
        status: "pending",
      },
      token: "raw-token",
    });
    const res = await POST(
      new Request("http://esi.test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: "a@b.com", role: "viewer" }),
      }),
      { params: Promise.resolve({ id: "p1" }) }
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.mode).toBe("invited");
    expect(createPendingVaultInvite).toHaveBeenCalled();
  });

  it("DELETE allows self-leave for collaborator", async () => {
    getCurrentUser.mockResolvedValue({ id: "collab-1", email: "c@esi.test" });
    getProjectRole.mockResolvedValue("contributor");
    const res = await DELETE(new Request("http://esi.test", { method: "DELETE" }), {
      params: Promise.resolve({ id: "p1", userId: "collab-1" }),
    });
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.left).toBe(true);
  });

  it("DELETE forbids contributor removing someone else", async () => {
    getCurrentUser.mockResolvedValue({ id: "collab-1", email: "c@esi.test" });
    getProjectRole.mockResolvedValue("contributor");
    const res = await DELETE(new Request("http://esi.test", { method: "DELETE" }), {
      params: Promise.resolve({ id: "p1", userId: "other-user" }),
    });
    expect(res.status).toBe(403);
  });

  it("POST blocks invites when owner plan has zero seats", async () => {
    getProjectRole.mockResolvedValue("owner");
    getCurrentUser.mockResolvedValue({ id: "owner-1", email: "owner@esi.test" });
    resolvePlanForUser.mockResolvedValue("free");
    mockFrom.mockImplementation((table: string) => {
      if (table === "projects") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: { title: "Vault", owner_id: "owner-1" },
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === "project_collaborators") {
        return {
          select: () => ({
            eq: async () => ({ data: [], error: null }),
          }),
        };
      }
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: null, error: null }),
          }),
        }),
      };
    });

    const res = await POST(
      new Request("http://esi.test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: "a@b.com", role: "viewer" }),
      }),
      { params: Promise.resolve({ id: "p1" }) }
    );
    expect(res.status).toBe(403);
    expect(createPendingVaultInvite).not.toHaveBeenCalled();
  });

  it("PATCH 404s when collaborator row is missing (no seat bypass)", async () => {
    getProjectRole.mockResolvedValue("owner");
    mockFrom.mockImplementation((table: string) => {
      if (table === "projects") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: { title: "Vault", owner_id: "owner-1" },
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === "project_collaborators") {
        const terminal = {
          maybeSingle: async () => ({ data: null, error: null }),
          eq: () => terminal,
        };
        return { select: () => ({ eq: () => terminal }) };
      }
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: null, error: null }),
          }),
        }),
      };
    });

    const res = await PATCH(
      new Request("http://esi.test", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: "viewer" }),
      }),
      { params: Promise.resolve({ id: "p1", userId: "brand-new-user" }) }
    );
    expect(res.status).toBe(404);
    const json = await res.json();
    expect(json.error).toMatch(/Invite them first/i);
  });
});
