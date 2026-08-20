import { describe, expect, it } from "vitest";
import { II1_TAG_MAX, sanitizeTaggedUserIds } from "@/lib/db/ii1-moment-tags";

describe("sanitizeTaggedUserIds", () => {
  const owner = "owner-1";

  it("skips the owner (self-tag)", () => {
    expect(sanitizeTaggedUserIds([owner, "friend-1"], owner)).toEqual(["friend-1"]);
  });

  it("drops blanks and duplicates", () => {
    expect(sanitizeTaggedUserIds(["", " a ", "a", "a", "b"], owner)).toEqual(["a", "b"]);
  });

  it("caps at II1_TAG_MAX", () => {
    const ids = Array.from({ length: II1_TAG_MAX + 5 }, (_, i) => `u${i}`);
    expect(sanitizeTaggedUserIds(ids, owner)).toHaveLength(II1_TAG_MAX);
  });

  it("returns empty when only the owner is listed", () => {
    expect(sanitizeTaggedUserIds([owner, owner, ""], owner)).toEqual([]);
  });
});
