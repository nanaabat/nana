import { describe, expect, it } from "vitest";
import {
  ii1ForkCaptionFromParent,
  ii1ForkDraftCaption,
  ii1ForkDraftHref,
  ii1VisiblePostCaption,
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

  it("hides attribution-only captions from the body", () => {
    expect(ii1VisiblePostCaption("Fork of @turkson")).toBe("");
    expect(ii1VisiblePostCaption("Fork")).toBe("");
    expect(ii1VisiblePostCaption("Island study")).toBe("Island study");
  });

  it("copies parent caption for new forks, not Fork of @handle", () => {
    expect(ii1ForkCaptionFromParent("Island study")).toBe("Island study");
    expect(ii1ForkCaptionFromParent("Fork of @turkson")).toBe("");
    expect(ii1ForkCaptionFromParent(null)).toBe("");
  });

  it("seeds draft caption from parent when own caption is legacy attribution", () => {
    expect(
      ii1ForkDraftCaption({
        momentCaption: "Fork of @turkson",
        parentCaption: "Island study",
      }),
    ).toBe("Island study");
    expect(
      ii1ForkDraftCaption({
        momentCaption: "My remake note",
        parentCaption: "Island study",
      }),
    ).toBe("My remake note");
  });

  it("builds fork draft composer href", () => {
    expect(ii1ForkDraftHref("moment-1")).toBe("/explore/create?draft=moment-1");
  });
});
