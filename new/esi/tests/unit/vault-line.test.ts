import { describe, expect, it } from "vitest";
import {
  DIRECT_LINE_COPY,
  THREAD_LINE_COPY,
  VAULT_LINE_COPY,
  encodePinupLineChip,
  lineKindLabel,
  normalizeLineQuery,
  parsePinupLineChip,
  threadLineHref,
  vaultLineFoldedPing,
  vaultLineHref,
  vaultLineOpenedPing,
} from "@/lib/projects/line";

describe("Line product shapes", () => {
  it("names Vault, Direct, and Thread Line", () => {
    expect(lineKindLabel("vault")).toBe("Vault Line");
    expect(lineKindLabel("direct")).toBe("Direct Line");
    expect(lineKindLabel("thread")).toBe("Thread Line");
    expect(VAULT_LINE_COPY).toMatch(/II\.I/);
    expect(THREAD_LINE_COPY).toMatch(/Office Hours/);
    expect(DIRECT_LINE_COPY).toMatch(/@username/);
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

  it("deep-links people and Office Hours tabs", () => {
    expect(vaultLineHref("v1")).toBe("/projects/v1?tab=people&line=vault");
    expect(threadLineHref("v1", "p1")).toBe("/projects/v1?tab=office_hours&pinup=p1&line=thread");
    expect(normalizeLineQuery("vault")).toBe("vault");
    expect(normalizeLineQuery("thread")).toBe("thread");
    expect(normalizeLineQuery("dm")).toBe("direct");
  });
});
