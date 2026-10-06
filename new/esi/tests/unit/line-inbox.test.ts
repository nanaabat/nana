import { describe, expect, it } from "vitest";
import {
  acceptMovesToFolder,
  chainInboxFolderLabel,
  chainKindBadge,
  chainKindFromThreadId,
  chainKindLabel,
  classifyChainFolder,
  groupChainThreadId,
  parseGroupChainThreadId,
  studioChainThreadId,
  TEAM_CHAIN_THREAD_ID,
} from "@/lib/projects/line-inbox";
import {
  chainLogNeedsJump,
  displayChainBody,
  encodeChainReply,
  parseChainReply,
} from "@/lib/projects/chain-reply";
import {
  chainShareFooter,
  chainShareInAppHref,
  chainShareKindLabel,
  encodeChainShare,
  isInAppChainHref,
  parseChainShare,
} from "@/lib/social/chain-share";
import { dmThreadPreviewLabel, parseDmPostShare } from "@/lib/social/dm-post-link";
import { activityCopyForNotification } from "@/lib/social/activity-copy";

describe("Chains inbox folders", () => {
  it("keeps vault, lounge, and team in their own folders", () => {
    expect(
      classifyChainFolder({ kind: "direct", memberStatus: "accepted" }),
    ).toBe("primary");
    expect(
      classifyChainFolder({ kind: "vault", memberStatus: "accepted" }),
    ).toBe("vault");
    expect(
      classifyChainFolder({ kind: "lounge", memberStatus: "accepted" }),
    ).toBe("lounge");
    expect(
      classifyChainFolder({ kind: "beta", memberStatus: "accepted" }),
    ).toBe("lounge");
    expect(
      classifyChainFolder({ kind: "douds", memberStatus: "accepted" }),
    ).toBe("douds");
    expect(
      classifyChainFolder({ kind: "team", memberStatus: "accepted" }),
    ).toBe("team");
    expect(
      classifyChainFolder({ kind: "group", memberStatus: "accepted", isCreator: false }),
    ).toBe("general");
  });

  it("puts inbound pending and hidden in Hidden requests", () => {
    expect(
      classifyChainFolder({ kind: "direct", memberStatus: "pending" }),
    ).toBe("requests");
    expect(
      classifyChainFolder({ kind: "group", memberStatus: "hidden", isCreator: false }),
    ).toBe("requests");
    expect(chainInboxFolderLabel("requests")).toBe("Hidden requests");
  });

  it("accepts a group invite into General unless the viewer created it", () => {
    expect(acceptMovesToFolder("group", false)).toBe("general");
    expect(acceptMovesToFolder("group", true)).toBe("primary");
    expect(acceptMovesToFolder("direct", false)).toBe("primary");
    expect(acceptMovesToFolder("vault", false)).toBe("vault");
  });

  it("pins rooms into Primary without collapsing kinds", () => {
    expect(
      classifyChainFolder({
        kind: "vault",
        memberStatus: "accepted",
        pinnedToPrimary: true,
      }),
    ).toBe("primary");
    expect(chainInboxFolderLabel("vault")).toBe("Vault");
    expect(chainInboxFolderLabel("lounge")).toBe("Lounge");
    expect(chainInboxFolderLabel("team")).toBe("Team Line");
  });

  it("labels chain kinds", () => {
    expect(chainKindLabel("vault")).toBe("Vault chain");
    expect(chainKindLabel("group")).toBe("Group chain");
    expect(chainKindLabel("lounge")).toBe("Lounge chain");
    expect(chainKindLabel("beta")).toBe("Beta chain");
    expect(chainKindLabel("douds")).toBe("Douds chain");
    expect(chainKindLabel("team")).toBe("Team Line");
    expect(chainKindFromThreadId("douds:campus")).toBe("douds");
    expect(chainKindFromThreadId("team:line")).toBe("team");
    expect(chainKindBadge("vault")).toBe("Vault");
    expect(chainKindBadge("team")).toBe("Team");
    expect(parseGroupChainThreadId(groupChainThreadId("abc"))).toBe("abc");
    expect(chainKindFromThreadId("vault:v1")).toBe("vault");
    expect(chainKindFromThreadId(TEAM_CHAIN_THREAD_ID)).toBe("team");
    const studioId = "11111111-1111-4111-8111-111111111111";
    expect(chainKindFromThreadId(studioChainThreadId(studioId))).toBe("studio");
    expect(classifyChainFolder({ kind: "studio", memberStatus: "accepted" })).toBe("team");
  });
});

describe("Chains share cards", () => {
  it("round-trips line, process, vault, and chronicle payloads", () => {
    const line = encodeChainShare({
      kind: "line",
      id: "11111111-1111-4111-8111-111111111111",
      href: "/explore/line?line=11111111-1111-4111-8111-111111111111",
      caption: "Facade note",
      handle: "maya",
      title: "Facade note",
    });
    const process = encodeChainShare({
      kind: "process",
      id: "post-abc",
      href: "/m/post-abc",
      caption: "First sketch",
      handle: "ada",
    });
    const vault = encodeChainShare({
      kind: "vault",
      id: "vault-1",
      href: "/projects/vault-1?tab=people",
      title: "Canopy",
    });
    const chronicle = encodeChainShare({
      kind: "chronicle",
      id: "st-1",
      href: "/projects/vault-1?tab=chronicle#state-st-1",
      title: "Facade",
    });

    expect(parseChainShare(line)?.kind).toBe("line");
    expect(parseChainShare(process)?.kind).toBe("process");
    expect(parseChainShare(vault)?.kind).toBe("vault");
    expect(parseChainShare(chronicle)?.kind).toBe("chronicle");
    expect(parseChainShare(process)?.id).toBe("post-abc");
  });

  it("labels kinds in ESI language and keeps in-app hrefs", () => {
    expect(chainShareKindLabel("line")).toBe("Line");
    expect(chainShareKindLabel("process")).toBe("Process");
    expect(chainShareKindLabel("vault")).toBe("Vault");
    expect(chainShareKindLabel("chronicle")).toBe("Chronicle");
    const href = chainShareInAppHref({
      kind: "process",
      id: "post-abc",
      href: "/m/post-abc",
    });
    expect(href).toBe("/m/post-abc");
    expect(isInAppChainHref(href)).toBe(true);
    expect(isInAppChainHref("https://google.com/search")).toBe(false);
    const footer = chainShareFooter({
      kind: "process",
      id: "post-abc",
      href: "/m/post-abc",
      caption: "First sketch",
      title: "First sketch",
      handle: "ada",
    });
    expect(footer.title).toMatch(/ada/);
    expect(footer.destination).toBe("Open process");
  });

  it("still parses legacy /m post shares", () => {
    const body = "First sketch\nhttps://tryesi.com/m/post-abc";
    expect(parseDmPostShare(body)?.postId).toBe("post-abc");
    expect(parseChainShare(body)?.kind).toBe("process");
    expect(dmThreadPreviewLabel(body)).toBe("Shared a process");
  });

  it("keeps reply linked when the body is a share card", () => {
    const share = encodeChainShare({
      kind: "process",
      id: "post-abc",
      href: "/m/post-abc",
      caption: "First sketch",
    });
    const packed = encodeChainReply({
      messageId: "msg-9",
      authorLabel: "Ada",
      snippet: "Shared a process",
      body: share,
    });
    const reply = parseChainReply(packed);
    expect(reply?.messageId).toBe("msg-9");
    expect(parseChainShare(reply?.body || "")?.kind).toBe("process");
    expect(displayChainBody(packed)).toContain("line-share:process");
  });
});

describe("Chains swipe reply and jump", () => {
  it("parses quote metadata off the sent body", () => {
    const packed = encodeChainReply({
      messageId: "aa",
      authorLabel: "FomrFamr",
      snippet: "@turkson on II.I",
      body: "yes",
    });
    expect(parseChainReply(packed)).toEqual({
      messageId: "aa",
      authorLabel: "FomrFamr",
      snippet: "@turkson on II.I",
      body: "yes",
    });
  });

  it("shows jump-to-bottom when scrolled up", () => {
    expect(
      chainLogNeedsJump({ scrollTop: 0, scrollHeight: 800, clientHeight: 400 }),
    ).toBe(true);
    expect(
      chainLogNeedsJump({ scrollTop: 390, scrollHeight: 800, clientHeight: 400 }),
    ).toBe(false);
  });
});

describe("Chains alert copy", () => {
  it("distinguishes request, Line, vault, lounge, and group", () => {
    expect(activityCopyForNotification("message", "chain_request")).toBe("sent a chain request");
    expect(activityCopyForNotification("message", "dm_thread")).toBe("sent you a Line");
    expect(activityCopyForNotification("message", "project")).toMatch(/vault chain/);
    expect(activityCopyForNotification("message", "lounge")).toMatch(/Lounge/);
    expect(activityCopyForNotification("message", "group_chain")).toMatch(/group chain/);
  });
});
