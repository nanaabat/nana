import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  prefetchProjectChronicle,
  prefetchPublicChronicle,
  readCachedProjectChronicle,
  scheduleChronicleIdle,
  vaultChronicleWarmScope,
} from "@/lib/media/prefetch-project-chronicle";
import { getWarmManifest, setWarmManifest } from "@/lib/media/warm-cache";

describe("vaultChronicleWarmScope", () => {
  it("builds stable WarmCache key per vault", () => {
    expect(vaultChronicleWarmScope("proj-1")).toBe("vault-chronicle:proj-1:main:moments");
    expect(vaultChronicleWarmScope("proj-1", "fork")).toBe("vault-chronicle:proj-1:fork:moments");
  });
});

describe("prefetchProjectChronicle", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          frames: [
            {
              stateId: "s1",
              oooEventId: "e1",
              label: "Tip",
              previewUrl: "/p/1.png",
              createdAt: "2026-01-01T00:00:00.000Z",
            },
          ],
          branches: ["main"],
        }),
      })),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    try {
      sessionStorage.clear();
    } catch {
      /* jsdom */
    }
  });

  it("fetches and writes WarmCache for Instant revisit", async () => {
    const payload = await prefetchProjectChronicle("proj-a");
    expect(payload?.frames).toHaveLength(1);
    expect(readCachedProjectChronicle("proj-a")?.frames[0]?.stateId).toBe("s1");
    expect(getWarmManifest(vaultChronicleWarmScope("proj-a"))).toBeTruthy();
  });

  it("cacheOnlyMiss returns cached without a second network call", async () => {
    setWarmManifest(vaultChronicleWarmScope("proj-b"), {
      frames: [{ stateId: "cached", label: "Cached", createdAt: "2026-01-01T00:00:00.000Z" }],
      branches: ["main"],
    });
    const fetchMock = globalThis.fetch as ReturnType<typeof vi.fn>;
    const payload = await prefetchProjectChronicle("proj-b", { cacheOnlyMiss: true });
    expect(payload?.frames[0]?.stateId).toBe("cached");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shares in-flight promises for concurrent hover+click", async () => {
    const fetchMock = globalThis.fetch as ReturnType<typeof vi.fn>;
    const [a, b] = await Promise.all([
      prefetchProjectChronicle("proj-c"),
      prefetchProjectChronicle("proj-c"),
    ]);
    expect(a?.frames[0]?.stateId).toBe("s1");
    expect(b?.frames[0]?.stateId).toBe("s1");
    const chronicleCalls = fetchMock.mock.calls.filter(
      (c) => typeof c[0] === "string" && String(c[0]).includes("/chronicle"),
    );
    expect(chronicleCalls).toHaveLength(1);
  });
});

describe("prefetchPublicChronicle", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          frames: [{ stateId: "pub", label: "Public", createdAt: "2026-01-01T00:00:00.000Z" }],
          branches: ["main"],
        }),
      })),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    try {
      sessionStorage.clear();
    } catch {
      /* jsdom */
    }
  });

  it("warms public vault chronicle for mode switches", async () => {
    const payload = await prefetchPublicChronicle("pub-1");
    expect(payload?.frames[0]?.stateId).toBe("pub");
  });
});

describe("scheduleChronicleIdle", () => {
  it("returns a cancel function in node (no window)", () => {
    const fn = vi.fn();
    const cancel = scheduleChronicleIdle(fn, 100);
    expect(typeof cancel).toBe("function");
    cancel();
    expect(fn).not.toHaveBeenCalled();
  });
});
