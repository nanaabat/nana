import { describe, expect, it } from "vitest";
import {
  DIRECT_CHAIN_COPY,
  THREAD_LINE_COPY,
  VAULT_CHAIN_COPY,
  chronicleMomentDragPayload,
  directChainHref,
  encodeChronicleMomentChip,
  encodePinupLineChip,
  lineKindLabel,
  normalizeLineQuery,
  parseChronicleMomentChip,
  parseChronicleMomentDrag,
  parsePinupLineChip,
  parseVaultChainThreadId,
  threadLineHref,
  vaultChainInboxHref,
  vaultChainThreadId,
  vaultGroupChainHref,
  vaultLineFoldedPing,
  vaultLineOpenedPing,
  vaultSealChainPing,
} from "@/lib/projects/line";

describe("Line product shapes", () => {
  it("names Vault chain, Direct chain, and Thread Line", () => {
    expect(lineKindLabel("vault")).toBe("Vault chain");
    expect(lineKindLabel("direct")).toBe("Direct chain");
    expect(lineKindLabel("thread")).toBe("Thread Line");
    expect(VAULT_CHAIN_COPY).toMatch(/group thread/);
    expect(VAULT_CHAIN_COPY).not.toMatch(/tryesi|II\.I/i);
    expect(THREAD_LINE_COPY).toMatch(/Office Hours/);
    expect(DIRECT_CHAIN_COPY).toMatch(/collaborator/);
  });

  it("builds seal chain ping copy for Phase 2", () => {
    expect(
      vaultSealChainPing({
        actorLabel: "Maya",
        sheetKey: "massing.3dm",
        sealLabel: "Facade pass",
        laneKey: "main",
      })
    ).toMatch(/Maya sealed massing\.3dm: Facade pass/);
  });

  it("round-trips Office Hours chips for Vault Line", () => {
    const body = encodePinupLineChip({ pinupId: "pr-1", title: "Canopy" });
    expect(parsePinupLineChip(body)).toEqual({ pinupId: "pr-1", title: "Canopy" });
    expect(vaultLineOpenedPing({ actorLabel: "B", pinupTitle: "Canopy", pinupId: "pr-1" })).toMatch(
      /opened Office Hours Canopy/
    );
    expect(
      vaultLineFoldedPing({
        actorLabel: "A",
        pinupTitle: "Canopy",
        pinupId: "pr-1",
        sheetKey: "boards.ai",
      })
    ).toMatch(/Pull boards\.ai/);
    expect(
      vaultLineFoldedPing({
        actorLabel: "A",
        pinupTitle: "Canopy",
        pinupId: "pr-1",
        sheetKey: "boards.ai",
      })
    ).toMatch(/See Pinup/);
  });

  it("round-trips Chronicle moment chips and vault chain thread ids", () => {
    const body = encodeChronicleMomentChip({ stateId: "st-1", title: "Facade" });
    expect(parseChronicleMomentChip(body)).toEqual({ stateId: "st-1", title: "Facade" });
    expect(vaultChainThreadId("v1")).toBe("vault:v1");
    expect(parseVaultChainThreadId("vault:v1")).toBe("v1");
    expect(parseVaultChainThreadId("abc")).toBeNull();
    expect(vaultChainInboxHref("v1")).toBe("/explore/line?surface=inbox&vault=v1");
    const drag = chronicleMomentDragPayload({ projectId: "v1", stateId: "st-1", title: "Facade" });
    expect(parseChronicleMomentDrag(drag)).toEqual({
      projectId: "v1",
      stateId: "st-1",
      title: "Facade",
    });
  });

  it("deep-links people and Office Hours tabs", () => {
    expect(vaultGroupChainHref("v1")).toBe("/projects/v1?tab=people&line=vault");
    expect(directChainHref("ada")).toBe("/explore/line?surface=inbox&peer=ada");
    expect(directChainHref()).toBe("/explore/line?surface=inbox");
    expect(threadLineHref("v1", "p1")).toBe("/projects/v1?tab=office_hours&pinup=p1&line=thread");
    expect(normalizeLineQuery("vault")).toBe("vault");
    expect(normalizeLineQuery("chain")).toBe("vault");
    expect(normalizeLineQuery("thread")).toBe("thread");
    expect(normalizeLineQuery("dm")).toBe("direct");
  });
});
