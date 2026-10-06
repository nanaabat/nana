import { beforeEach, describe, expect, it, vi } from "vitest";
import { sha256Hex } from "@/lib/security/bearer-token-limits";

const mockFrom = vi.fn();
const mockAdmin = {
  from: (...args: unknown[]) => mockFrom(...args),
  auth: { admin: {} },
};

vi.mock("@/lib/db/service-role", () => ({
  createSupabaseServiceRoleClient: () => mockAdmin,
}));

vi.mock("@/lib/db/ooo-vault-links", () => ({
  getVaultLinkByProjectId: vi.fn(async () => null),
}));

vi.mock("@/config/env", () => ({
  env: { NEXT_PUBLIC_APP_URL: "https://esi.test" },
}));

import {
  acceptVaultInvite,
  createPendingVaultInvite,
  isValidInviteEmail,
  isVaultCollabRole,
  mintVaultInviteToken,
  normalizeInviteEmail,
  resendPendingVaultInvite,
  vaultInviteAcceptUrl,
} from "@/lib/db/vault-collaborator-invites";

describe("vault collaborator invite helpers", () => {
  it("normalizes and validates emails", () => {
    expect(normalizeInviteEmail("  A@B.Com ")).toBe("a@b.com");
    expect(isValidInviteEmail("a@b.com")).toBe(true);
    expect(isValidInviteEmail("nope")).toBe(false);
    expect(isValidInviteEmail("")).toBe(false);
  });

  it("accepts only vault collab roles", () => {
    expect(isVaultCollabRole("contributor")).toBe(true);
    expect(isVaultCollabRole("owner")).toBe(false);
    expect(isVaultCollabRole("admin")).toBe(false);
  });

  it("mints opaque tokens hashed with sha256", () => {
    const { token, tokenHash } = mintVaultInviteToken();
    expect(token.length).toBeGreaterThan(20);
    expect(tokenHash).toBe(sha256Hex(token));
    expect(tokenHash).not.toBe(token);
  });

  it("builds accept URLs under /vault-invite", () => {
    const url = vaultInviteAcceptUrl("tok+1", "https://esi.test/");
    expect(url).toBe("https://esi.test/vault-invite/tok%2B1");
  });
});

function inviteAdminMock(opts: {
  tokenHash: string;
  inviteRow: Record<string, unknown>;
  projectTitle?: string;
  vaultId?: string | null;
  acceptEmailMismatch?: boolean;
}) {
  const { tokenHash, inviteRow, projectTitle = "Tower", vaultId = null } = opts;
  mockFrom.mockImplementation((table: string) => {
    if (table === "vault_collaborator_invites") {
      return {
        select: () => ({
          eq: (col: string, val: string) => {
            if (col === "token_hash") {
              return {
                maybeSingle: async () =>
                  val === tokenHash
                    ? { data: inviteRow, error: null }
                    : { data: null, error: null },
              };
            }
            return {
              maybeSingle: async () => ({ data: inviteRow, error: null }),
              eq: () => ({
                select: () => ({
                  maybeSingle: async () => ({
                    data: {
                      ...inviteRow,
                      status: "accepted",
                      accepted_by: "user-2",
                      accepted_at: new Date().toISOString(),
                    },
                    error: null,
                  }),
                }),
              }),
            };
          },
        }),
        update: () => {
          const api: Record<string, unknown> = {
            eq: () => api,
            select: () => ({
              maybeSingle: async () => ({
                data: {
                  ...inviteRow,
                  status: "accepted",
                  accepted_by: "user-2",
                  accepted_at: new Date().toISOString(),
                },
                error: null,
              }),
            }),
            then: (resolve: (v: unknown) => unknown) =>
              Promise.resolve({ data: null, error: null }).then(resolve),
          };
          return api;
        },
      };
    }
    if (table === "projects") {
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: { title: projectTitle }, error: null }),
          }),
        }),
      };
    }
    if (table === "project_collaborators") {
      return { upsert: async () => ({ error: null }) };
    }
    if (table === "ooo_vault_links") {
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: vaultId ? { vault_id: vaultId } : null,
              error: null,
            }),
          }),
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
}

describe("acceptVaultInvite", () => {
  beforeEach(() => {
    mockFrom.mockReset();
  });

  it("rejects wrong signed-in email", async () => {
    const { token, tokenHash } = mintVaultInviteToken();
    inviteAdminMock({
      tokenHash,
      inviteRow: {
        id: "inv-1",
        project_id: "proj-1",
        email: "invitee@esi.test",
        role: "contributor",
        invited_by: "owner-1",
        status: "pending",
        accepted_by: null,
        accepted_at: null,
        expires_at: new Date(Date.now() + 60_000).toISOString(),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
    });

    await expect(
      acceptVaultInvite({
        token,
        userId: "user-1",
        userEmail: "other@esi.test",
      })
    ).rejects.toThrow(/Sign in as invitee@esi.test/i);
  });

  it("rejects expired invites", async () => {
    const { token, tokenHash } = mintVaultInviteToken();
    inviteAdminMock({
      tokenHash,
      inviteRow: {
        id: "inv-exp",
        project_id: "proj-1",
        email: "invitee@esi.test",
        role: "contributor",
        invited_by: "owner-1",
        status: "pending",
        accepted_by: null,
        accepted_at: null,
        expires_at: new Date(Date.now() - 1000).toISOString(),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
    });

    await expect(
      acceptVaultInvite({
        token,
        userId: "user-1",
        userEmail: "invitee@esi.test",
      })
    ).rejects.toThrow(/no longer valid|expired/i);
  });

  it("accepts matching email and returns first_clone", async () => {
    const { token, tokenHash } = mintVaultInviteToken();
    inviteAdminMock({
      tokenHash,
      projectTitle: "Shared Tower",
      vaultId: "vault-abc",
      inviteRow: {
        id: "inv-2",
        project_id: "proj-2",
        email: "invitee@esi.test",
        role: "viewer",
        invited_by: "owner-1",
        status: "pending",
        accepted_by: null,
        accepted_at: null,
        expires_at: new Date(Date.now() + 60_000).toISOString(),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
    });

    const result = await acceptVaultInvite({
      token,
      userId: "user-2",
      userEmail: "Invitee@esi.test",
    });
    expect(result.invite.status).toBe("accepted");
    expect(result.first_clone.project_id).toBe("proj-2");
    expect(result.first_clone.title).toBe("Shared Tower");
    expect(result.first_clone.vault_id).toBe("vault-abc");
    expect(result.first_clone.open_paths.web_project).toBe("/projects/proj-2");
    expect(result.first_clone.role).toBe("viewer");
    expect(result.first_clone.working_branch).toBe("main");
    expect(result.first_clone.vault_bind?.vault_id).toBe("vault-abc");
    expect(result.first_clone.vault_bind?.membership_role).toBe("viewer");
    expect(result.first_clone.vault_bind?.esi_project_id).toBe("proj-2");
  });

  it("contributor invite reconnects the same vault on a stable @handle branch", async () => {
    const { token, tokenHash } = mintVaultInviteToken();
    inviteAdminMock({
      tokenHash,
      projectTitle: "Shared Tower",
      vaultId: "vault-abc",
      inviteRow: {
        id: "inv-3",
        project_id: "proj-2",
        email: "invitee@esi.test",
        role: "contributor",
        invited_by: "owner-1",
        status: "pending",
        accepted_by: null,
        accepted_at: null,
        expires_at: new Date(Date.now() + 60_000).toISOString(),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
    });

    const result = await acceptVaultInvite({
      token,
      userId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
      userEmail: "invitee@esi.test",
    });
    expect(result.first_clone.role).toBe("contributor");
    expect(result.first_clone.vault_id).toBe("vault-abc");
    expect(result.first_clone.working_branch).toBe("@invitee");
    expect(result.first_clone.vault_bind?.vault_id).toBe("vault-abc");
    expect(result.first_clone.vault_bind?.membership_role).toBe("contributor");
    expect(result.first_clone.vault_bind?.working_branch).toBe("@invitee");
    expect(result.first_clone.vault_bind?.timeline_id).toBe(
      "tl_collab_aaaaaaaabbbbccccddddeeeeeeeeeeee",
    );
  });
});

describe("createPendingVaultInvite + resend", () => {
  beforeEach(() => {
    mockFrom.mockReset();
  });

  it("creates a pending invite with hashed token", async () => {
    const inserted: Record<string, unknown>[] = [];
    mockFrom.mockImplementation((table: string) => {
      if (table !== "vault_collaborator_invites") {
        return { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) };
      }
      return {
        update: () => ({
          eq: () => ({
            eq: () => ({
              eq: async () => ({ error: null }),
            }),
          }),
        }),
        insert: (row: Record<string, unknown>) => {
          inserted.push(row);
          return {
            select: () => ({
              single: async () => ({
                data: {
                  id: "new-inv",
                  project_id: row.project_id,
                  email: row.email,
                  role: row.role,
                  invited_by: row.invited_by,
                  status: "pending",
                  accepted_by: null,
                  accepted_at: null,
                  expires_at: row.expires_at,
                  created_at: row.created_at,
                  updated_at: row.updated_at,
                },
                error: null,
              }),
            }),
          };
        },
      };
    });

    const { invite, token } = await createPendingVaultInvite({
      projectId: "p1",
      email: "New@esi.test",
      role: "contributor",
      invitedBy: "owner-1",
    });
    expect(invite.email).toBe("new@esi.test");
    expect(invite.role).toBe("contributor");
    expect(token.length).toBeGreaterThan(10);
    expect(inserted[0]?.token_hash).toBe(sha256Hex(token));
    expect(inserted[0]?.token_hash).not.toBe(token);
  });

  it("resend rotates token hash and expiry", async () => {
    const existing = {
      id: "inv-r",
      project_id: "p1",
      email: "a@esi.test",
      role: "viewer",
      invited_by: "owner-1",
      status: "pending",
      accepted_by: null,
      accepted_at: null,
      expires_at: new Date(Date.now() + 1000).toISOString(),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    let updatedHash: string | null = null;

    mockFrom.mockImplementation((table: string) => {
      if (table !== "vault_collaborator_invites") {
        return { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) };
      }
      return {
        select: () => ({
          eq: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: existing, error: null }),
              }),
            }),
          }),
        }),
        update: (patch: Record<string, unknown>) => {
          updatedHash = String(patch.token_hash || "");
          return {
            eq: () => ({
              eq: () => ({
                select: () => ({
                  single: async () => ({
                    data: { ...existing, ...patch, expires_at: patch.expires_at },
                    error: null,
                  }),
                }),
              }),
            }),
          };
        },
      };
    });

    const { token, invite } = await resendPendingVaultInvite({
      projectId: "p1",
      inviteId: "inv-r",
    });
    expect(invite.id).toBe("inv-r");
    expect(updatedHash).toBe(sha256Hex(token));
    expect(new Date(invite.expires_at).getTime()).toBeGreaterThan(Date.now());
  });
});
