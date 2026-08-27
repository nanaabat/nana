import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import {
  buildFilesOnlyShareData,
  buildLinkShareData,
  canShareExact,
  isShareAbortError,
  isShareableImageFile,
  isShareableMediaFile,
  isShareableVideoFile,
  shareFileOrLink,
  shareFilesOnly,
  shareLinkOnly,
} from "@/lib/social/web-share";

function makeJpegFile(size = 1200, name = "ii1-post.jpg"): File {
  const bytes = new Uint8Array(size);
  return new File([bytes], name, { type: "image/jpeg" });
}

describe("web-share helpers", () => {
  it("accepts jpeg/png within size; rejects empty or huge", () => {
    expect(isShareableImageFile(makeJpegFile(500))).toBe(true);
    expect(isShareableImageFile(new File([new Uint8Array(10)], "x.png", { type: "image/png" }))).toBe(
      true,
    );
    expect(isShareableImageFile(new File([], "empty.jpg", { type: "image/jpeg" }))).toBe(false);
    expect(
      isShareableImageFile(new File([new Uint8Array(10)], "x.bin", { type: "application/octet-stream" })),
    ).toBe(false);
    expect(isShareableImageFile(makeJpegFile(9 * 1024 * 1024))).toBe(false);
  });

  it("accepts short video files for Photos-oriented share", () => {
    const mp4 = new File([new Uint8Array(2000)], "clip.mp4", { type: "video/mp4" });
    expect(isShareableVideoFile(mp4)).toBe(true);
    expect(isShareableMediaFile(mp4)).toBe(true);
    expect(isShareableMediaFile(makeJpegFile())).toBe(true);
  });

  it("builds files-only payload without url/text (iOS-safe)", () => {
    const file = makeJpegFile();
    const data = buildFilesOnlyShareData(file);
    expect(data.files).toEqual([file]);
    expect(data).not.toHaveProperty("url");
    expect(data).not.toHaveProperty("text");
    expect(data).not.toHaveProperty("title");
  });

  it("builds multi-file files-only payload", () => {
    const a = makeJpegFile(100, "a.jpg");
    const b = makeJpegFile(100, "b.jpg");
    const data = buildFilesOnlyShareData([a, b]);
    expect(data.files).toEqual([a, b]);
    expect(data).not.toHaveProperty("url");
  });

  it("builds link share with url + optional text", () => {
    expect(buildLinkShareData({ url: "https://tryesi.com/m/1", text: "hi", title: "II.I" })).toEqual({
      url: "https://tryesi.com/m/1",
      text: "hi",
      title: "II.I",
    });
  });

  it("detects AbortError only", () => {
    expect(isShareAbortError(new DOMException("x", "AbortError"))).toBe(true);
    expect(isShareAbortError(new DOMException("x", "NotAllowedError"))).toBe(false);
    expect(isShareAbortError(new Error("no"))).toBe(false);
  });
});

describe("shareFileOrLink", () => {
  const originalNavigator = globalThis.navigator;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    Object.defineProperty(globalThis, "navigator", {
      value: originalNavigator,
      configurable: true,
      writable: true,
    });
  });

  it("shares files-only when canShare accepts that exact payload", async () => {
    const file = makeJpegFile();
    const share = vi.fn().mockResolvedValue(undefined);
    const canShare = vi.fn((data: ShareData) => Array.isArray(data.files) && !data.url);
    Object.defineProperty(globalThis, "navigator", {
      value: { share, canShare, clipboard: { writeText: vi.fn() } },
      configurable: true,
    });

    const outcome = await shareFileOrLink({
      file,
      text: "caption\nhttps://x/m/1",
      url: "https://x/m/1",
      title: "II.I",
    });

    expect(outcome).toBe("shared_file");
    expect(share).toHaveBeenCalledTimes(1);
    expect(share.mock.calls[0][0]).toEqual({ files: [file] });
    expect(share.mock.calls[0][0].url).toBeUndefined();
  });

  it("falls back to link share when file share throws (non-abort)", async () => {
    const file = makeJpegFile();
    const share = vi
      .fn()
      .mockRejectedValueOnce(new DOMException("bad", "DataError"))
      .mockResolvedValueOnce(undefined);
    const canShare = vi.fn(() => true);
    Object.defineProperty(globalThis, "navigator", {
      value: { share, canShare, clipboard: { writeText: vi.fn() } },
      configurable: true,
    });

    const outcome = await shareFileOrLink({
      file,
      text: "hi",
      url: "https://x/m/1",
    });

    expect(outcome).toBe("shared_link");
    expect(share).toHaveBeenCalledTimes(2);
    expect(share.mock.calls[0][0]).toEqual({ files: [file] });
    expect(share.mock.calls[1][0].url).toBe("https://x/m/1");
  });

  it("does not attempt files when canShare rejects files payload", async () => {
    const file = makeJpegFile();
    const share = vi.fn().mockResolvedValue(undefined);
    const canShare = vi.fn((data: ShareData) => !data.files);
    Object.defineProperty(globalThis, "navigator", {
      value: { share, canShare, clipboard: { writeText: vi.fn() } },
      configurable: true,
    });

    const outcome = await shareFileOrLink({
      file,
      text: "hi",
      url: "https://x/m/1",
    });

    expect(outcome).toBe("shared_link");
    expect(share).toHaveBeenCalledTimes(1);
    expect(share.mock.calls[0][0].files).toBeUndefined();
  });

  it("returns cancelled on AbortError without clipboard spam", async () => {
    const share = vi.fn().mockRejectedValue(new DOMException("cancel", "AbortError"));
    const writeText = vi.fn();
    Object.defineProperty(globalThis, "navigator", {
      value: { share, canShare: () => true, clipboard: { writeText } },
      configurable: true,
    });

    const outcome = await shareLinkOnly({
      text: "hi",
      url: "https://x/m/1",
    });

    expect(outcome).toBe("cancelled");
    expect(writeText).not.toHaveBeenCalled();
  });

  it("canShareExact never throws", () => {
    Object.defineProperty(globalThis, "navigator", {
      value: {
        canShare: () => {
          throw new Error("boom");
        },
      },
      configurable: true,
    });
    expect(canShareExact({ url: "https://x" })).toBe(false);
  });
});

describe("shareFilesOnly", () => {
  const originalNavigator = globalThis.navigator;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    Object.defineProperty(globalThis, "navigator", {
      value: originalNavigator,
      configurable: true,
      writable: true,
    });
  });

  it("shares files-only and never falls back to a link", async () => {
    const file = makeJpegFile();
    const share = vi.fn().mockResolvedValue(undefined);
    const canShare = vi.fn((data: ShareData) => Array.isArray(data.files) && !data.url);
    Object.defineProperty(globalThis, "navigator", {
      value: { share, canShare },
      configurable: true,
    });

    const outcome = await shareFilesOnly([file]);
    expect(outcome).toBe("shared");
    expect(share).toHaveBeenCalledTimes(1);
    expect(share.mock.calls[0][0]).toEqual({ files: [file] });
  });

  it("returns unavailable when share is missing (no link spam)", async () => {
    Object.defineProperty(globalThis, "navigator", {
      value: {},
      configurable: true,
    });
    expect(await shareFilesOnly([makeJpegFile()])).toBe("unavailable");
  });
});
