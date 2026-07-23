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
    vi.stubGlobal("window", { open, setTimeout: (fn: () => void) => { fn(); return 0 as unknown as number; } });
    await downloadChronicleExactCad(tipFrame());
    expect(open).toHaveBeenCalledWith(
      "/api/states/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/download",
      "_blank",
      "noopener,noreferrer",
    );
    expect(open).toHaveBeenCalledWith(
      "/api/states/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/download?format=vault-bind",
      "_blank",
      "noopener,noreferrer",
    );
  });

  it("Open in CAD uses same download path when tip ready", async () => {
    const open = vi.fn();
    vi.stubGlobal("window", {
      open,
      setTimeout: (fn: () => void) => {
        fn();
        return 0 as unknown as number;
      },
    });
    const msg = await openChronicleInCad(tipFrame());
    expect(open).toHaveBeenCalled();
    expect(open).toHaveBeenCalledWith(
      "/api/states/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/download?format=vault-bind",
      "_blank",
      "noopener,noreferrer",
    );
    expect(msg).toMatch(/Saved house\.3dm/);
    expect(msg).toMatch(/vault bind/);
  });

  it("click-time tip readiness unlocks Download when frame.canDownload is false", async () => {
    const open = vi.fn();
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        tip_ready: true,
        tip_state_id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
        tip_filename: "tip.3dm",
        project_id: "proj-1",
        reason: "ready",
      }),
    });
    vi.stubGlobal("window", {
      open,
      setTimeout: (fn: () => void) => {
        fn();
        return 0 as unknown as number;
      },
    });
    vi.stubGlobal("fetch", fetchMock);
    await downloadChronicleExactCad(
      tipFrame({
        canDownload: false,
        downloadKind: undefined,
        stateId: "local-only",
      }),
      "proj-1",
    );
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/projects/proj-1/ooo/tip-cad",
      expect.objectContaining({ method: "GET" }),
    );
    expect(open).toHaveBeenCalledWith(
      "/api/states/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/download",
      "_blank",
      "noopener,noreferrer",
    );
    expect(open).toHaveBeenCalledWith(
      "/api/states/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/download?format=vault-bind",
      "_blank",
      "noopener,noreferrer",
    );
  });

  it("Open in CAD blocks with tip readiness copy when no tip", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        tip_ready: false,
        tip_state_id: null,
        reason: "no_tip_on_project",
      }),
    });
    vi.stubGlobal("fetch", fetchMock);
    await expect(
      openChronicleInCad(
        tipFrame({
          canDownload: false,
          downloadKind: undefined,
          tipCadBlockedReason: "no_tip_on_project",
        }),
        "proj-1",
      ),
    ).rejects.toThrow(/Chronicle ready|No exact file on web yet/);
  });
});
