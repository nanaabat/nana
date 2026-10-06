import { afterEach, describe, expect, it, vi } from "vitest";
import {
  downloadChronicleExactCad,
  downloadVaultPackage,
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
  const click = vi.fn();
  const appendChild = vi.fn();
  const remove = vi.fn();
  const createObjectURL = vi.fn(() => "blob:cad");
  const revokeObjectURL = vi.fn();
  vi.stubGlobal("URL", { createObjectURL, revokeObjectURL });
  vi.stubGlobal("window", {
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
  return { click, createObjectURL, appendChild };
}

describe("Chronicle Download + Open (web)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("Download exact refuses empty CAD bytes (never saves a blank file)", async () => {
    stubBrowserDownload();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          url: "https://storage.example/tip",
          filename: "house.3dm",
          byte_size: 0,
        }),
      });
    vi.stubGlobal("fetch", fetchMock);
    await expect(downloadChronicleExactCad(tipFrame())).rejects.toThrow(/empty/i);
    expect(fetchMock).toHaveBeenCalledTimes(1);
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
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/states/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/download?format=vault-bind",
      expect.objectContaining({ method: "GET" }),
    );
  });

  it("Open in CAD launches Desk via esi:// and does not re-download", async () => {
    const created: { href: string }[] = [];
    const click = vi.fn();
    vi.stubGlobal("document", {
      createElement: () => {
        const el = { href: "", rel: "", click, remove: vi.fn() };
        created.push(el);
        return el;
      },
      body: { appendChild: vi.fn() },
    });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const msg = await openChronicleInCad(tipFrame(), "proj-vault-1");

    expect(fetchMock).not.toHaveBeenCalled();
    expect(click).toHaveBeenCalled();
    expect(created[0]?.href).toMatch(/^esi:\/\/chronicle\/open\?/);
    expect(created[0]?.href).toContain("project=proj-vault-1");
    expect(created[0]?.href).toContain("state=aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa");
    expect(created[0]?.href).toContain("open=1");
    expect(msg).toMatch(/Opening in Desk/);
    expect(msg).toMatch(/Rhino|CAD|Desk/i);
  });

  it("Open in CAD resolves tip-cad when frame.canDownload is false", async () => {
    stubBrowserDownload();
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
    vi.stubGlobal("fetch", fetchMock);

    const msg = await openChronicleInCad(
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
    expect(msg).toMatch(/Opening in Desk/);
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

  it("Download vault saves CAD plus the .ooo.json bind for a shared member", async () => {
    const { click, createObjectURL } = stubBrowserDownload();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          title: "Shared Tower",
          empty: false,
          sheets: [
            {
              filename: "tower.3dm",
              download_url: "https://storage.example/tower.3dm",
              byte_size: 12,
            },
          ],
          vault_bind: {
            vault_id: "proj_abc123",
            membership_role: "contributor",
            working_branch: "@alex",
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        blob: async () => new Blob([new Uint8Array([1, 2, 3, 4])]),
      });
    vi.stubGlobal("fetch", fetchMock);

    const note = await downloadVaultPackage("esi-project-1");
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/projects/esi-project-1/vault-package?lane_key=main",
      expect.objectContaining({ method: "GET" }),
    );
    expect(createObjectURL).toHaveBeenCalledTimes(2);
    expect(click).toHaveBeenCalledTimes(2);
    expect(note).toMatch(/\.ooo\.json/);
  });
});
