import { describe, expect, it } from "vitest";
import { runAdminLeastPrivilege, runGithubMainProtection, runOooHostSplit } from "@/lib/trust/checks";
import { TRUST_CONTROLS, TRUST_POLICY_VERSION, TRUST_TESTS } from "@/lib/trust/catalog";
import { buildTrustSnapshot, emptyTrustRuntime } from "@/lib/trust/snapshot";

describe("trust program", () => {
  it("keeps every automated test pointed at a real control", () => {
    const keys = new Set(TRUST_CONTROLS.map((control) => control.key));
    for (const test of TRUST_TESTS) {
      expect(keys.has(test.controlKey)).toBe(true);
    }
  });

  it("passes the host split and least-privilege checks from this repo", () => {
    expect(runOooHostSplit().status).toBe("pass");
    expect(runAdminLeastPrivilege().status).toBe("pass");
  });

  it("records GitHub as unavailable when no token is configured", async () => {
    const previous = process.env.GITHUB_TOKEN;
    const previousGh = process.env.GH_TOKEN;
    delete process.env.GITHUB_TOKEN;
    delete process.env.GH_TOKEN;
    const result = await runGithubMainProtection();
    if (previous === undefined) delete process.env.GITHUB_TOKEN;
    else process.env.GITHUB_TOKEN = previous;
    if (previousGh === undefined) delete process.env.GH_TOKEN;
    else process.env.GH_TOKEN = previousGh;
    expect(result.status).toBe("unavailable");
    expect(result.summary.toLowerCase()).toContain("github_token");
  });

  it("fails branch protection when GitHub says main is unprotected", async () => {
    const previous = process.env.GITHUB_TOKEN;
    process.env.GITHUB_TOKEN = "test-token";
    const result = await runGithubMainProtection(async () => new Response("{}", { status: 404 }));
    if (previous === undefined) delete process.env.GITHUB_TOKEN;
    else process.env.GITHUB_TOKEN = previous;
    expect(result.status).toBe("fail");
    expect(result.summary).toContain("no branch protection");
  });

  it("marks an acknowledgement only for the current policy version", () => {
    const runtime = emptyTrustRuntime();
    runtime.dbReady = true;
    runtime.acks = [
      {
        policyKey: "access-control",
        policyVersion: "1999-01-01",
        email: "a@tryesi.com",
        createdAt: "2026-10-04T00:00:00.000Z",
      },
      {
        policyKey: "access-control",
        policyVersion: TRUST_POLICY_VERSION,
        email: "a@tryesi.com",
        createdAt: "2026-10-04T01:00:00.000Z",
      },
    ];
    runtime.exceptions = [
      {
        id: "1",
        controlKey: "vendors",
        reason: "DPA still with counsel",
        acceptedBy: "a@tryesi.com",
        expiresOn: "2026-01-01",
        createdAt: "2026-10-01T00:00:00.000Z",
      },
    ];
    const snapshot = buildTrustSnapshot(runtime, "2026-10-04");
    const access = snapshot.policies.find((policy) => policy.key === "access-control");
    expect(access?.acknowledgedBy).toEqual(["a@tryesi.com"]);
    expect(snapshot.exceptions[0]?.open).toBe(false);
    expect(snapshot.tests).toHaveLength(3);
  });
});
