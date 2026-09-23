import { describe, expect, it, vi, beforeEach } from "vitest";

const mockResolvePresentedUsers = vi.fn();
const mockGetVaultLinkByVaultId = vi.fn();
const mockGetProjectRole = vi.fn();
const mockChooseStudioAccount = vi.fn();
const mockCountOwnedProjects = vi.fn();

vi.mock("@/lib/auth/session", () => ({
  resolvePresentedUsers: (...args: unknown[]) => mockResolvePresentedUsers(...args),
  getCurrentUser: vi.fn(),
}));

vi.mock("@/lib/db/ooo-vault-links", () => ({
  getVaultLinkByVaultId: (...args: unknown[]) => mockGetVaultLinkByVaultId(...args),
}));

vi.mock("@/lib/db/project-access", () => ({
  getProjectRole: (...args: unknown[]) => mockGetProjectRole(...args),
}));

vi.mock("@/lib/echo/device-lease", () => ({
  lookupDeviceLease: vi.fn().mockResolvedValue(null),
  readDeviceLeaseHeader: vi.fn().mockReturnValue(null),
}));

vi.mock("@/lib/db/link-account", () => ({
  chooseStudioAccount: (...args: unknown[]) => mockChooseStudioAccount(...args),
  countOwnedProjects: (...args: unknown[]) => mockCountOwnedProjects(...args),
  studioUserFromPermit: (input: { ticketUserId?: string | null; leaseUserId?: string | null }) => {
    const ticket = input.ticketUserId?.trim() || null;
    const lease = input.leaseUserId?.trim() || null;
    if (lease) {
      return {
        accountUserId: lease,
        adoptFromUserId: ticket && ticket !== lease ? ticket : null,
      };
    }
    if (ticket) return { accountUserId: ticket, adoptFromUserId: null };
    return null;
  },
}));

vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
}));

describe("requireCadVaultLink collaborator access", () => {
  beforeEach(() => {
    mockResolvePresentedUsers.mockReset();
    mockGetVaultLinkByVaultId.mockReset();
    mockGetProjectRole.mockReset();
    mockChooseStudioAccount.mockReset();
    mockCountOwnedProjects.mockReset();
    mockChooseStudioAccount.mockReturnValue(null);
    mockCountOwnedProjects.mockResolvedValue(0);
    vi.resetModules();
  });

  it("allows a contributor collaborator to Seal against the owner's link", async () => {
    const collab = { id: "collab-1", email: "c@tryesi.com" };
    mockResolvePresentedUsers.mockResolvedValue({
      ticketUser: collab,
      leaseUser: null,
    });
    mockGetVaultLinkByVaultId.mockResolvedValue({
      vault_id: "proj_shared",
      esi_project_id: "esi-shared",
      owner_id: "owner-1",
      esi_project_url: "https://tryesi.com/projects/esi-shared",
    });
    mockGetProjectRole.mockResolvedValue("contributor");

    const { requireCadVaultLink } = await import("@/lib/ooo/cad-vault-actor");
    const gate = await requireCadVaultLink("proj_shared");
    expect(gate.ok).toBe(true);
    if (gate.ok) {
      expect(gate.user.id).toBe("collab-1");
      expect(gate.link.owner_id).toBe("owner-1");
    }
  });

  it("rejects a non-member", async () => {
    const stranger = { id: "stranger-1", email: "x@tryesi.com" };
    mockResolvePresentedUsers.mockResolvedValue({
      ticketUser: stranger,
      leaseUser: null,
    });
    mockGetVaultLinkByVaultId.mockResolvedValue({
      vault_id: "proj_owned",
      esi_project_id: "esi-owned",
      owner_id: "owner-1",
      esi_project_url: "https://tryesi.com/projects/esi-owned",
    });
    mockGetProjectRole.mockResolvedValue("none");

    const { requireCadVaultLink } = await import("@/lib/ooo/cad-vault-actor");
    const gate = await requireCadVaultLink("proj_owned");
    expect(gate.ok).toBe(false);
    if (!gate.ok) {
      expect(gate.code).toBe("vault_not_linked");
    }
  });
});
