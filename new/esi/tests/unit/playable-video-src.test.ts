import { describe, expect, it } from "vitest";
import { withPlayableVideoHint } from "@/lib/media/playable-video-src";

describe("withPlayableVideoHint", () => {
  it("adds play=1 to vault viewcard preview paths", () => {
    expect(withPlayableVideoHint("/api/projects/abc/viewcard/preview")).toBe(
      "/api/projects/abc/viewcard/preview?play=1",
    );
  });

  it("adds play=1 to moment media proxies", () => {
    expect(withPlayableVideoHint("/api/moments/media?path=s3m:foo/bar.mp4")).toBe(
      "/api/moments/media?path=s3m%3Afoo%2Fbar.mp4&play=1",
    );
  });

  it("ignores direct files and data URLs", () => {
    expect(withPlayableVideoHint("https://cdn.example/clip.mp4")).toBeNull();
    expect(withPlayableVideoHint("blob:https://tryesi.com/x")).toBeNull();
  });
});
