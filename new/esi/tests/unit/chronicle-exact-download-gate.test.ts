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

function stubBrowserDownload() {
  const open = vi.fn();
  const click = vi.fn();
  const appendChild = vi.fn();
  const remove = vi.fn();
  const createObjectURL = vi.fn(() => "blob:cad");
  const revokeObjectURL = vi.fn();
  vi.stubGlobal("URL", { createObjectURL, revokeObjectURL });
  vi.stubGlobal("window", {
    open,
    setTimeout: (fn: () => void) => {
      fn();
      return 0 as unknown as number;
    },
  });
  vi.stubGlobal("document", {
    createElement: () => ({
      href: "",
      download: "",
      rel: "",
      click,
      remove,
    }),
    body: { appendChild },
  });
  return { open, click, createObjectURL };
}

describe("Chronicle Download + Open (web)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("Download exact pulls CAD bytes with .3dm filename (repairs extensionless tip)", async () => {
    const { click, createObjectURL } = stubBrowserDownload();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          url: "https://storage.example/tip",
          filename: "BAA",
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        blob: async () => new Blob([new Uint8Array([1, 2, 3])]),
      })
      .mockResolvedValueOnce({
        ok: true,
        text: async () => '{"vault_id":"proj_1"}',
      });
    vi.stubGlobal("fetch", fetchMock);

    await downloadChronicleExactCad(tipFrame());

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/states/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/download?format=json",
      expect.objectContaining({ method: "GET" }),
    );
    expect(createObjectURL).toHaveBeenCalled();
    expect(click).toHaveBeenCalled();
    // Companion bind fetched after CAD.
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/states/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/download?format=vault-bind",
      expect.objectContaining({ method: "GET" }),
    );
  });

  it("Open in CAD uses same download path when tip ready", async () => {
    stubBrowserDownload();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          url: "https://storage.example/tip",
          filename: "house.3dm",
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        blob: async () => new Blob([new Uint8Array([9])]),
      })
      .mockResolvedValueOnce({
        ok: true,
        text: async () => "{}",
      });
    vi.stubGlobal("fetch", fetchMock);
    const msg = await openChronicleInCad(tipFrame());
    expect(fetchMock).toHaveBeenCalled();
    expect(msg).toMatch(/Saved house\.3dm/);
    expect(msg).toMatch(/vault bind/);
  });

  it("click-time tip readiness unlocks Download when frame.canDownload is false", async () => {
    stubBrowserDownload();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          tip_ready: true,
          tip_state_id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
          tip_filename: "tip.3dm",
          project_id: "proj-1",
          reason: "ready",
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          url: "https://storage.example/tip2",
          filename: "tip.3dm",
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        blob: async () => new Blob([new Uint8Array([4])]),
      })
      .mockResolvedValueOnce({
        ok: true,
        text: async () => "{}",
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
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/states/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/download?format=json",
      expect.objectContaining({ method: "GET" }),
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
