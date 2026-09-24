import { describe, expect, it } from "vitest";
import { buildHeyDoodSessionInfo } from "@/lib/ooo/hey-dood-session";

describe("hey dood session", () => {
  it("stays off unless the ring explicitly allows it", () => {
    expect(buildHeyDoodSessionInfo(false).teacher_enabled).toBe(false);
    expect(buildHeyDoodSessionInfo(true).teacher_enabled).toBe(true);
  });
});
