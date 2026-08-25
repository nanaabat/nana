import { describe, expect, it } from "vitest";
import {
  ii1ForkDraftHref,
  isIi1ForkDraftMoment,
  isIi1MediaForkMoment,
  isIi1MediaForkPost,
  parseIi1ForkParentHandle,
} from "@/lib/ii1/fork-copy";

describe("ii1 media fork helpers", () => {
  it("detects legacy caption forks", () => {
    expect(isIi1MediaForkPost("Fork of @studio")).toBe(true);
    expect(isIi1MediaForkPost("hello")).toBe(false);
  });

  it("detects fork rows by parent id", () => {
    expect(isIi1MediaForkMoment({ forkParentMomentId: "abc" })).toBe(true);
    expect(isIi1MediaForkMoment({ caption: "hello" })).toBe(false);
  });

  it("marks private fork rows as drafts", () => {
    expect(isIi1ForkDraftMoment({ forkParentMomentId: "abc", visibility: "private" })).toBe(true);
    expect(isIi1ForkDraftMoment({ forkParentMomentId: "abc", visibility: "public" })).toBe(false);
  });

  it("parses parent handle from fork caption", () => {
    expect(parseIi1ForkParentHandle("Fork of @Studio_II")).toBe("studio_ii");
  });

  it("builds fork draft composer href", () => {
    expect(ii1ForkDraftHref("moment-1")).toBe("/explore/create?draft=moment-1");
  });
});
