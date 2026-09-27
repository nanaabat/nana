import { describe, expect, it } from "vitest";
import {
  buildHeyDoudSttSessionInfo,
  heyDoudCloudSttAllowed,
  pickHeyDoudVisionModel,
} from "@/lib/ooo/hey-dood-stt";

describe("hey dood stt", () => {
  it("keeps cloud off without a key or ring", () => {
    expect(
      heyDoudCloudSttAllowed({ ringAllowed: true, devSwitch: false, hasApiKey: false }),
    ).toBe(false);
    expect(buildHeyDoudSttSessionInfo({ cloudAllowed: false, hasApiKey: false }).mode).toBe(
      "cloud_unconfigured",
    );
    expect(buildHeyDoudSttSessionInfo({ cloudAllowed: false, hasApiKey: true }).mode).toBe(
      "local_default",
    );
  });

  it("returns not implemented when cloud is allowed and keyed", () => {
    const info = buildHeyDoudSttSessionInfo({ cloudAllowed: true, hasApiKey: true });
    expect(info.mode).toBe("cloud_not_implemented");
    expect(info.local_whisper).toBe(true);
  });

  it("routes long or heavy utterances to the deep model", () => {
    const fast = "gpt-4o-mini";
    const deep = "gpt-4o";
    expect(pickHeyDoudVisionModel("hi", fast, deep)).toBe(fast);
    expect(pickHeyDoudVisionModel("x".repeat(130), fast, deep)).toBe(deep);
    expect(pickHeyDoudVisionModel("hey dood boolean union help", fast, deep)).toBe(deep);
  });
});
