import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  isCadTipFile,
  resolveForkTipGate,
  tipHostPackageFromEsiFiles,
} from "@/lib/ooo/fork-tip-gate";

const mockAdmin = vi.fn();

vi.mock("@/lib/db/service-role", () => ({
  createSupabaseServiceRoleClient: () => mockAdmin(),
}));

function chain(result: { data: unknown; error: unknown }) {
  const self: {
    select: () => typeof self;
    eq: () => typeof self;
    order: () => typeof self;
    limit: () => typeof self;
    maybeSingle: () => Promise<{ data: unknown; error: unknown }>;
    lte: () => typeof self;
    then: Promise<{ data: unknown; error: unknown }>["then"];
  } = {
    select: () => self,
    eq: () => self,
    order: () => self,
    limit: () => self,
    maybeSingle: () => Promise.resolve(result),
    lte: () => self,
    then: (onFulfilled, onRejected) =>
      Promise.resolve(result).then(onFulfilled, onRejected),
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

describe("isCadTipFile / tipHostPackageFromEsiFiles", () => {
  beforeEach(() => {
    mockAdmin.mockReset();
  });

  it("prefers CAD tip over preview bytes when synthesizing host_package", async () => {
    mockAdmin.mockReturnValue({
      from: (table: string) => {
        if (table === "states") {
          return chain({ data: [{ id: "state-tip" }], error: null });
        }
        if (table === "state_files") {
          return chain({
            data: [
              {
                sha256: "previewhash",
                mime_type: "image/png",
                original_filename: "preview.png",
                file_size_bytes: 12,
                storage_path: "previews/p.png",
              },
              {
                sha256: "cadhash",
                mime_type: "application/octet-stream",
                original_filename: "model.3dm",
                file_size_bytes: 99,
                storage_path: "states/model.3dm",
              },
            ],
            error: null,
          });
        }
        if (table === "ooo_vault_links") {
          return chain({ data: null, error: null });
        }
        return chain({ data: null, error: null });
      },
    });

    expect(
      isCadTipFile({
        sha256: "x",
        original_filename: "preview.png",
        mime_type: "image/png",
      })
    ).toBe(false);

    const pkg = await tipHostPackageFromEsiFiles("parent-esi");
    expect(pkg).not.toBeNull();
    expect(pkg?.host_tool).toBe("rhino");
    expect(pkg?.tip_record_id).toBe("state-tip");
    expect(pkg?.tip_artifact.content_hash).toBe("sha256:cadhash");
    expect(pkg?.tip_artifact.locator).toBe("states/model.3dm");
  });
});
