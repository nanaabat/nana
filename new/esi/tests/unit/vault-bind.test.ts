import { describe, expect, it } from "vitest";
import {
  buildVaultBindPayload,
  isCoreStyleVaultId,
  mintOooVaultId,
  vaultBindToSidecarJson,
} from "@/lib/ooo/vault-bind";

describe("vault-bind (fork / dual-laptop)", () => {
  it("mints Core-style proj_ ids", () => {
    const id = mintOooVaultId();
    expect(isCoreStyleVaultId(id)).toBe(true);
    expect(id.startsWith("proj_")).toBe(true);
  });

  it("rejects Esi UUIDs as Core vault ids", () => {
    expect(isCoreStyleVaultId("5bd0888d-f1f3-4a4e-a50c-82caa436453a")).toBe(false);
    expect(isCoreStyleVaultId("")).toBe(false);
  });

  it("builds fork_rebind sidecar payload", () => {
    const bind = buildVaultBindPayload({
      vaultId: "proj_abc123",
      esiProjectId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      forkRebind: true,
      tipRecordId: "rec_1",
      hostTool: "rhino",
      appOrigin: "https://tryesi.com",
    });
    expect(bind.fork_rebind).toBe(true);
    expect(bind.esi_project_url).toContain("/projects/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa");
    const sidecar = vaultBindToSidecarJson(bind, "C:\\\\Users\\\\a\\\\tip.3dm");
    expect(sidecar.vault_id).toBe("proj_abc123");
    expect(sidecar.host_path).toContain("tip.3dm");
    expect(sidecar.fork_rebind).toBe(true);
    expect(sidecar.esi_project_id).toBe("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa");
  });

  it("carries role, sheet, and working branch for a collaborator download", () => {
    const bind = buildVaultBindPayload({
      vaultId: "proj_abc123",
      esiProjectId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      sheetKey: "BAN.3dm",
      membershipRole: "contributor",
      workingBranch: "@alex",
      timelineId: "tl_collab_aaaaaaaa",
      actorHandle: "alex",
      appOrigin: "https://tryesi.com",
    });
    expect(bind.membership_role).toBe("contributor");
    expect(bind.working_branch).toBe("@alex");
    expect(bind.sheet_key).toBe("BAN.3dm");
    const sidecar = vaultBindToSidecarJson(bind, "C:\\\\Users\\\\a\\\\BAN.3dm");
    expect(sidecar.timeline_id).toBe("tl_collab_aaaaaaaa");
    expect(sidecar.actor_handle).toBe("alex");
  });
});
