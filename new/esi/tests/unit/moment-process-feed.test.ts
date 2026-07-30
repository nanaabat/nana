import { describe, expect, it } from "vitest";
import { momentFeedAt, momentProcessContinued } from "@/lib/db/profiles";

describe("momentFeedAt", () => {
  it("uses created_at when the post has never been continued", () => {
    expect(
      momentFeedAt({ createdAt: "2026-01-01T00:00:00.000Z", processUpdatedAt: undefined }),
    ).toBe("2026-01-01T00:00:00.000Z");
  });

  it("uses process_updated_at when it is after created_at", () => {
    expect(
      momentFeedAt({
        createdAt: "2026-01-01T00:00:00.000Z",
        processUpdatedAt: "2026-01-05T00:00:00.000Z",
      }),
    ).toBe("2026-01-05T00:00:00.000Z");
  });

  it("falls back to created_at when process_updated_at is not after it", () => {
    expect(
      momentFeedAt({
        createdAt: "2026-01-05T00:00:00.000Z",
        processUpdatedAt: "2026-01-01T00:00:00.000Z",
      }),
    ).toBe("2026-01-05T00:00:00.000Z");
    expect(
      momentFeedAt({
        createdAt: "2026-01-05T00:00:00.000Z",
        processUpdatedAt: "2026-01-05T00:00:00.000Z",
      }),
    ).toBe("2026-01-05T00:00:00.000Z");
  });
});

describe("momentProcessContinued", () => {
  it("is false when the post has never been continued", () => {
    expect(
      momentProcessContinued({ createdAt: "2026-01-01T00:00:00.000Z", processUpdatedAt: undefined }),
    ).toBe(false);
  });

  it("is true only when process_updated_at is strictly after created_at", () => {
    expect(
      momentProcessContinued({
        createdAt: "2026-01-01T00:00:00.000Z",
        processUpdatedAt: "2026-01-05T00:00:00.000Z",
      }),
    ).toBe(true);
    expect(
      momentProcessContinued({
        createdAt: "2026-01-05T00:00:00.000Z",
        processUpdatedAt: "2026-01-05T00:00:00.000Z",
      }),
    ).toBe(false);
    expect(
      momentProcessContinued({
        createdAt: "2026-01-05T00:00:00.000Z",
        processUpdatedAt: "2026-01-01T00:00:00.000Z",
      }),
    ).toBe(false);
  });
});
