import { describe, expect, it } from "vitest";
import { testerColorFromEmail, testerInitials } from "@/lib/beta/tester-color";

describe("testerColorFromEmail", () => {
  it("is stable for the same email", () => {
    const a = testerColorFromEmail("james_musasizi@gsd.harvard.edu");
    const b = testerColorFromEmail("James_Musasizi@gsd.harvard.edu");
    expect(a.bg).toBe(b.bg);
    expect(a.hue).toBe(b.hue);
  });

  it("differs across people", () => {
    const a = testerColorFromEmail("a@example.com");
    const b = testerColorFromEmail("b@example.com");
    expect(a.bg).not.toBe(b.bg);
  });

  it("builds initials from name", () => {
    expect(testerInitials("James Musasizi", "x@y.com")).toBe("JM");
  });
});
