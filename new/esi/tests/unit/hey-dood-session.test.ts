import { describe, expect, it } from "vitest";
import {
  buildHeyDoodSessionInfo,
  heyDoodBuddyForDownload,
  heyDoodTeacherAllowed,
} from "@/lib/ooo/hey-dood-session";

describe("hey dood session", () => {
  it("stays off unless the ring explicitly allows it", () => {
    expect(buildHeyDoodSessionInfo(false).teacher_enabled).toBe(false);
    expect(buildHeyDoodSessionInfo(true).teacher_enabled).toBe(true);
    expect(buildHeyDoodSessionInfo(true).ux_opted_in).toBe(false);
    expect(buildHeyDoodSessionInfo(true, true).ux_opted_in).toBe(true);
  });

  it("opens the staff download for staff plan or admin even when the ring is closed", () => {
    expect(heyDoodTeacherAllowed({ ringAllowed: false })).toBe(false);
    expect(heyDoodTeacherAllowed({ ringAllowed: false, plan: "beta" })).toBe(false);
    expect(heyDoodTeacherAllowed({ ringAllowed: false, plan: "staff" })).toBe(true);
    expect(heyDoodTeacherAllowed({ ringAllowed: false, isStaff: true })).toBe(true);
    expect(heyDoodTeacherAllowed({ ringAllowed: true, plan: "free" })).toBe(true);
  });

  it("keeps the plain download quiet and stamps voice only on buddy=voice", () => {
    expect(heyDoodBuddyForDownload(null, true)).toBe("quiet");
    expect(heyDoodBuddyForDownload("", true)).toBe("quiet");
    expect(heyDoodBuddyForDownload("quiet", true)).toBe("quiet");
    expect(heyDoodBuddyForDownload("voice", true)).toBe("voice");
    expect(heyDoodBuddyForDownload(null, false)).toBe("quiet");
    expect(heyDoodBuddyForDownload("voice", false)).toBe("voice");
  });
});
