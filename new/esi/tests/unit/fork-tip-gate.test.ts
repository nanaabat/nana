import { describe, expect, it, vi, beforeEach } from "vitest";
import { resolveForkTipGate } from "@/lib/ooo/fork-tip-gate";

const mockAdmin = vi.fn();

vi.mock("@/lib/db/service-role", () => ({
  createSupabaseServiceRoleClient: () => mockAdmin(),
}));

function chain(result: { data: unknown; error: unknown }) {
  const self = {
    select: () => self,
    eq: () => self,
    order: () => self,
    limit: () => self,
    maybeSingle: () => Promise.resolve(result),
    lte: () => self,
  };
  return self;
}

describe("resolveForkTipGate", () => {
  beforeEach(() => {
    mockAdmin.mockReset();
  });

  it("accepts Rhino host_package immediately", async () => {
    const gate = await resolveForkTipGate({
      parentProjectId: "parent-esi",
      hostPackage: {
        host_tool: "rhino",
        tip_record_id: "rec_1",
        tip_artifact: { content_type: "application/x-rhino-3dm", content_hash: "sha256:abc" },
      },
    });
    expect(gate).toEqual({ ok: true, mode: "host_package" });
    expect(mockAdmin).not.toHaveBeenCalled();
  });

  it("blocks Echo-linked vaults without host package", async () => {
    mockAdmin.mockReturnValue({
      from: (table: string) => {
        if (table === "ooo_vault_links") {
          return chain({ data: { vault_id: "proj_parent" }, error: null });
        }
        if (table === "states") {
          return chain({ data: [], error: null });
        }
        return chain({ data: null, error: null });
      },
    });

    const gate = await resolveForkTipGate({ parentProjectId: "parent-esi" });
    expect(gate.ok).toBe(false);
    if (!gate.ok) {
      expect(gate.error).toMatch(/Open Exact|tip CAD|Rhino/i);
    }
  });
});
