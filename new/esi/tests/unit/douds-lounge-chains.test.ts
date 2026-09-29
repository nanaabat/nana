import { describe, expect, it } from "vitest";
import {
  DOUDS_CAMPUS_THREAD_ID,
  canSeeDoudsGroupChain,
  canSeeDoudsLounge,
  canSeeTeamChain,
  doudsChainAllowsImages,
  doudsGroupThreadId,
  parseDoudsChainThreadId,
  slugifyDoudsGroupName,
} from "@/lib/doud-campus/douds-chains";
import { chainFolderHint, chainFolderEmptyCopy } from "@/lib/ii1/shipped-lines";
import { classifyChainFolder, chainKindFromThreadId } from "@/lib/projects/line-inbox";
import { doudsChainInboxHref } from "@/lib/projects/line";

const GROUP = "11111111-1111-4111-8111-111111111111";

describe("Douds Lounge access", () => {
  it("opens the campus folder to douds and to staff", () => {
    expect(canSeeDoudsLounge({ staffOrAdmin: false, doudCampus: true })).toBe(true);
    expect(canSeeDoudsLounge({ staffOrAdmin: true, doudCampus: false })).toBe(true);
    expect(canSeeDoudsLounge({ staffOrAdmin: false, doudCampus: false })).toBe(false);
  });

  it("keeps a group chain to members, and opens every group to staff", () => {
    expect(canSeeDoudsGroupChain({ staffOrAdmin: false, member: true })).toBe(true);
    expect(canSeeDoudsGroupChain({ staffOrAdmin: false, member: false })).toBe(false);
    expect(canSeeDoudsGroupChain({ staffOrAdmin: true, member: false })).toBe(true);
  });

  it("keeps Team Chain internal even for Doud Campus", () => {
    expect(canSeeTeamChain({ adminConsole: false, doudCampus: true })).toBe(false);
    expect(canSeeTeamChain({ adminConsole: true, doudCampus: true })).toBe(true);
    expect(canSeeTeamChain({ adminConsole: false })).toBe(false);
    expect(classifyChainFolder({ kind: "douds", memberStatus: "accepted" })).toBe("douds");
    expect(classifyChainFolder({ kind: "team", memberStatus: "accepted" })).toBe("team");
    expect(chainKindFromThreadId(DOUDS_CAMPUS_THREAD_ID)).toBe("douds");
    expect(chainKindFromThreadId("team:line")).toBe("team");
  });
});

describe("Douds Lounge rooms", () => {
  it("allows photos on the campus chain and on group chains", () => {
    expect(doudsChainAllowsImages(DOUDS_CAMPUS_THREAD_ID)).toBe(true);
    expect(doudsChainAllowsImages(doudsGroupThreadId(GROUP))).toBe(true);
    expect(doudsChainAllowsImages("team:line")).toBe(false);
    expect(parseDoudsChainThreadId(DOUDS_CAMPUS_THREAD_ID)?.scope).toBe("campus");
    expect(parseDoudsChainThreadId(doudsGroupThreadId(GROUP))?.groupId).toBe(GROUP);
    expect(parseDoudsChainThreadId("douds:group:nope")).toBeNull();
  });

  it("slugs group names into channel marks", () => {
    expect(slugifyDoudsGroupName("Monday 9")).toBe("monday-9");
    expect(doudsChainInboxHref(DOUDS_CAMPUS_THREAD_ID)).toBe(
      "/explore/line?surface=inbox&folder=douds&thread=douds%3Acampus",
    );
  });

  it("tells douds that Team is separate", () => {
    expect(chainFolderHint("douds")).toMatch(/photos are welcome/);
    expect(chainFolderHint("team")).toMatch(/Staff rooms/);
    expect(chainFolderHint("team")).toMatch(/not part of Douds Lounge/);
    expect(chainFolderEmptyCopy("douds")).toMatch(/Doud Campus/);
  });
});
