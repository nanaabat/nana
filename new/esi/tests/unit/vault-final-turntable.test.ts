import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import {
  chronicleFramingOf,
  lastToFirstStills,
  pickFinalSealFrame,
} from "@/lib/chronicle/chronicle-turntable";
import { markVaultOpenedFrom, vaultReturnPath } from "@/lib/navigation/vault-return";
import { readVerseReturn, saveVerseReturn } from "@/lib/projects/verse-return-state";
import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";

const frame = (over: Partial<PublicChronicleFrame>): PublicChronicleFrame =>
  ({
    stateId: "s",
    label: "Moment",
    previewUrl: null,
    previewKind: "image",
    createdAt: "2026-01-01T00:00:00.000Z",
    isSealTip: false,
    modelUrl: null,
    modelRefs: null,
    ...over,
  }) as PublicChronicleFrame;

describe("final Seal pick", () => {
  it("prefers the newest Seal with a mesh, then the newest moment with one", () => {
    const frames = [
      frame({ stateId: "a", isSealTip: true, modelUrl: "/mesh/a" }),
      frame({ stateId: "b", modelUrl: "/mesh/b" }),
      frame({ stateId: "c", isSealTip: true }),
    ];
    expect(pickFinalSealFrame(frames)?.stateId).toBe("a");
    expect(pickFinalSealFrame(frames.slice(1))?.stateId).toBe("b");
    expect(pickFinalSealFrame([frame({})])).toBeNull();
    expect(pickFinalSealFrame(null)).toBeNull();
  });

  it("lists stills from the last version back to the first without repeats", () => {
    const frames = [
      frame({ stateId: "1", previewUrl: "/p/1.png" }),
      frame({ stateId: "2", previewUrl: "/p/2.png" }),
      frame({ stateId: "3", previewUrl: "/p/2.png" }),
      frame({ stateId: "4", previewUrl: "/p/4.mp4", previewKind: "video" }),
      frame({ stateId: "5", previewUrl: "/p/5.png" }),
    ];
    expect(lastToFirstStills(frames)).toEqual(["/p/5.png", "/p/2.png", "/p/1.png"]);
  });
});

describe("vault framing", () => {
  const box = (x: number, y: number, z: number) =>
    new THREE.Box3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(x, y, z));

  it("reads wide forms horizontal, towers vertical, cubes square", () => {
    expect(chronicleFramingOf(box(30, 30, 2))).toBe("horizontal");
    expect(chronicleFramingOf(box(2, 2, 30))).toBe("vertical");
    expect(chronicleFramingOf(new THREE.Box3())).toBe("square");
  });
});

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (k) => data.get(k) ?? null,
    key: (i) => [...data.keys()][i] ?? null,
    removeItem: (k) => void data.delete(k),
    setItem: (k, v) => void data.set(k, String(v)),
  };
}

describe("Back from a vault", () => {
  let path = "/projects?tab=verse";

  beforeEach(() => {
    vi.stubGlobal("sessionStorage", memoryStorage());
    vi.stubGlobal("window", {
      location: {
        origin: "https://tryesi.com",
        get href() {
          return `https://tryesi.com${path}`;
        },
        get pathname() {
          return path.split("?")[0];
        },
        get search() {
          const q = path.indexOf("?");
          return q >= 0 ? path.slice(q) : "";
        },
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  const clickOn = (href: string | null) => ({
    target: {
      closest: () => (href ? { href } : null),
    } as unknown as EventTarget,
  });

  it("returns to the feed the vault was opened from, not the vault itself", () => {
    path = "/projects?tab=verse";
    markVaultOpenedFrom(clickOn("/v/someone/tower"));
    path = "/v/someone/tower";
    expect(vaultReturnPath()).toBe("/projects?tab=verse");
    path = "/projects?tab=verse";
    expect(vaultReturnPath()).toBeNull();
  });

  it("does not lend the feed to a different vault opened later", () => {
    path = "/projects?tab=verse";
    markVaultOpenedFrom(clickOn("/v/someone/tower"));
    path = "/v/someone/bridge";
    expect(vaultReturnPath()).toBeNull();
  });

  it("ignores clicks that are not on a link", () => {
    path = "/projects?tab=verse";
    markVaultOpenedFrom(clickOn("/v/someone/tower"));
    path = "/projects?tab=vaultverse";
    markVaultOpenedFrom(clickOn(null));
    path = "/v/someone/tower";
    expect(vaultReturnPath()).toBe("/projects?tab=verse");
  });

  it("has no return path when opened cold", () => {
    path = "/v/someone/tower";
    expect(vaultReturnPath()).toBeNull();
  });

  it("restores Verse posts, filters, and scroll for the same tab only", () => {
    saveVerseReturn({
      tab: "verse",
      posts: [{ id: "p1" }],
      nextOffset: 12,
      query: "",
      mode: "trending",
      world: "all",
      scrollTop: 840,
    });
    const back = readVerseReturn<{ id: string }, string, string>("verse");
    expect(back?.posts).toEqual([{ id: "p1" }]);
    expect(back?.nextOffset).toBe(12);
    expect(back?.scrollTop).toBe(840);
    expect(readVerseReturn("vaultverse")).toBeNull();
  });

  it("forgets a stale feed after thirty minutes", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-10-06T08:00:00Z"));
    saveVerseReturn({
      tab: "verse",
      posts: [],
      nextOffset: null,
      query: "",
      mode: "trending",
      world: "all",
      scrollTop: 0,
    });
    vi.setSystemTime(new Date("2026-10-06T08:31:00Z"));
    expect(readVerseReturn("verse")).toBeNull();
  });
});
