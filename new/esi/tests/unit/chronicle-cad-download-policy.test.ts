import { describe, expect, it } from "vitest";
import { chronicleFrameExposesCadDownload } from "@/lib/chronicle/chronicle-cad-download-policy";

describe("chronicle CAD download policy", () => {
  it("exposes download when this row has its own Seal/Save blob", () => {
    expect(
      chronicleFrameExposesCadDownload({
        hasPrimary: false,
        hasRecordTip: true,
        hasGos: false,
        isLatest: false,
        hasProjectTip: true,
      }),
    ).toBe(true);
  });

  it("does not let ordinary moments inherit the latest vault tip", () => {
    expect(
      chronicleFrameExposesCadDownload({
        hasPrimary: false,
        hasRecordTip: false,
        hasGos: false,
        isLatest: false,
        hasProjectTip: true,
      }),
    ).toBe(false);
  });

  it("lets the latest row download the current tip", () => {
    expect(
      chronicleFrameExposesCadDownload({
        hasPrimary: false,
        hasRecordTip: false,
        hasGos: false,
        isLatest: true,
        hasProjectTip: true,
      }),
    ).toBe(true);
  });
});
