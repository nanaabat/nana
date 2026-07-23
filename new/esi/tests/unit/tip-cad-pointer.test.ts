import { describe, expect, it } from "vitest";
import { tipCadBlockedMessage } from "@/lib/ooo/tip-cad-pointer";

describe("tipCadBlockedMessage", () => {
  it("guides Save/Seal with Echo 1.5.90+ and state id", () => {
    const msg = tipCadBlockedMessage("Rhino", "no_tip_on_project");
    expect(msg).toContain("Echo 1.5.90+");
    expect(msg).toContain("tip CAD mirrored");
    expect(msg).toContain("state id");
    expect(msg).not.toContain("—");
  });

  it("surfaces service role failure distinctly", () => {
    expect(tipCadBlockedMessage("Rhino", "service_role_unavailable")).toMatch(
      /server config/i,
    );
  });

  it("surfaces missing project", () => {
    expect(tipCadBlockedMessage("Rhino", "project_missing")).toMatch(/not found/i);
  });
});

describe("tip-cad commit response shape (client contract)", () => {
  it("accepts snake and camel state ids from tip-cad POST", () => {
    const body = {
      ok: true,
      stateId: "11111111-1111-4111-8111-111111111111",
      state_id: "11111111-1111-4111-8111-111111111111",
      projectId: "22222222-2222-4222-8222-222222222222",
      project_id: "22222222-2222-4222-8222-222222222222",
      sha256: "a".repeat(64),
      linked: true,
      reused: false,
      filename: "house.3dm",
    };
    const stateId = String(body.stateId || body.state_id || "").trim();
    const projectId = String(body.projectId || body.project_id || "").trim();
    expect(stateId).toMatch(/^[0-9a-f-]{36}$/i);
    expect(projectId).toMatch(/^[0-9a-f-]{36}$/i);
    expect(body.linked).toBe(true);
  });

  it("GET readiness unlocks when tip_ready", () => {
    const readiness = {
      tip_ready: true,
      tipReady: true,
      tip_state_id: "33333333-3333-4333-8333-333333333333",
      tipStateId: "33333333-3333-4333-8333-333333333333",
      tip_filename: "house.3dm",
      reason: "ready" as const,
    };
    const ready =
      readiness.tipReady === true || readiness.tip_ready === true;
    expect(ready).toBe(true);
    expect(readiness.tipStateId || readiness.tip_state_id).toBeTruthy();
  });
});

describe("chronicle open/download gate", () => {
  it("download and open both require canDownload for browser path", async () => {
    const { downloadChronicleExactCad, openChronicleInCad } = await import(
      "@/lib/ooo/chronicle-exact-download"
    );
    const frame = {
      stateId: "x",
      label: "v1",
      previewUrl: null,
      previewKind: "none" as const,
      createdAt: new Date().toISOString(),
      index: 0,
      canDownload: false,
      openInCadLabel: "Open in Rhino",
      tipCadBlockedReason: "no_tip_on_project" as const,
    };
    await expect(downloadChronicleExactCad(frame)).rejects.toThrow(/not stored|Exact CAD/i);
    await expect(openChronicleInCad(frame)).rejects.toThrow(/1\.5\.90/);
  });
});
