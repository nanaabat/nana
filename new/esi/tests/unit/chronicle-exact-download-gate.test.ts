import { afterEach, describe, expect, it, vi } from "vitest";
import {
  downloadChronicleExactCad,
  openChronicleInCad,
} from "@/lib/ooo/chronicle-exact-download";
import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";

function tipFrame(overrides: Partial<PublicChronicleFrame> = {}): PublicChronicleFrame {
  return {
    stateId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    label: "v42",
    previewUrl: null,
    previewKind: "none",
    createdAt: new Date().toISOString(),
    index: 0,
    canDownload: true,
    downloadKind: "state_primary",
    downloadFilename: "house.3dm",
    filename: "house.3dm",
    openInCadLabel: "Open in Rhino",
    ...overrides,
  };
}

describe("Chronicle Download + Open (web)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("Download exact opens state download when canDownload", async () => {
    const open = vi.fn();
    vi.stubGlobal("window", { open });
    await downloadChronicleExactCad(tipFrame());
    expect(open).toHaveBeenCalledWith(
      "/api/states/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/download",
      "_blank",
      "noopener,noreferrer",
    );
  });

  it("Open in CAD uses same download path when tip ready", async () => {
    const open = vi.fn();
    vi.stubGlobal("window", { open });
    const msg = await openChronicleInCad(tipFrame());
    expect(open).toHaveBeenCalled();
    expect(msg).toMatch(/Saved house\.3dm/);
    expect(msg).toMatch(/Rhino/);
  });

  it("Open in CAD blocks with tip readiness copy when no tip", async () => {
    await expect(
      openChronicleInCad(
        tipFrame({
          canDownload: false,
          downloadKind: undefined,
          tipCadBlockedReason: "no_tip_on_project",
        }),
      ),
    ).rejects.toThrow(/No exact file on web yet/);
  });
});
