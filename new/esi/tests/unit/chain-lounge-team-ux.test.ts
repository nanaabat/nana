import { describe, expect, it } from "vitest";
import {
  chainChannelLabel,
  cleanChainDisplayName,
} from "@/lib/projects/chain-display-name";
import {
  canComposeInChainFolder,
  loungeChainThreadId,
  loungeChannelForChainId,
  parseChainInboxSearch,
  parseLoungeChainThreadId,
  parseTeamChainThreadId,
  teamChainThreadId,
} from "@/lib/projects/line-inbox";
import {
  betaChainInboxHref,
  loungeChainInboxHref,
  teamChainInboxHref,
} from "@/lib/projects/line";
import {
  chainFolderEmptyCopy,
  chainFolderHint,
  II1_LINE_CHAINS_FOLDER_HINT_LOUNGE,
  II1_LINE_CHAINS_FOLDER_HINT_TEAM,
} from "@/lib/ii1/shipped-lines";

describe("chain display names", () => {
  it("strips Vault and Lounge suffixes", () => {
    expect(cleanChainDisplayName("MicroBuilder Vault")).toBe("MicroBuilder");
    expect(cleanChainDisplayName("Beta Lounge")).toBe("Beta");
    expect(cleanChainDisplayName("Studio Chain")).toBe("Studio");
    expect(cleanChainDisplayName("Plain")).toBe("Plain");
  });

  it("formats Slack-style channel marks", () => {
    expect(chainChannelLabel("general")).toBe("#general");
    expect(chainChannelLabel("#bugs")).toBe("#bugs");
  });
});

describe("lounge and team chain ids", () => {
  it("maps lounge kinds to thread ids", () => {
    expect(loungeChainThreadId("general")).toBe("lounge:general");
    expect(loungeChainThreadId("bug")).toBe("lounge:bug");
    expect(loungeChainThreadId("announcements")).toBe("lounge:announcements");
    expect(parseLoungeChainThreadId("lounge:howto")).toBe("howto");
    expect(parseLoungeChainThreadId("beta:program")).toBe("announcements");
    expect(loungeChannelForChainId("lounge:access")).toBe("access");
  });

  it("maps team channels", () => {
    expect(teamChainThreadId("product")).toBe("team:product");
    expect(parseTeamChainThreadId("team:line")).toBe("general");
    expect(parseTeamChainThreadId("team:ops")).toBe("ops");
  });
});

describe("Line world deep links", () => {
  it("opens lounge and team as Line folders, not Slack apps", () => {
    expect(loungeChainInboxHref()).toBe("/explore/line?surface=inbox&folder=lounge");
    expect(loungeChainInboxHref("lounge:bug")).toBe(
      "/explore/line?surface=inbox&folder=lounge&thread=lounge%3Abug",
    );
    expect(betaChainInboxHref()).toContain("folder=lounge");
    expect(betaChainInboxHref()).toContain("thread=lounge%3Aannouncements");
    expect(teamChainInboxHref()).toBe("/explore/line?surface=inbox&folder=team");
  });

  it("parses canonical and legacy inbox search", () => {
    expect(parseChainInboxSearch("folder=lounge&thread=lounge:bug")).toEqual({
      folder: "lounge",
      threadId: "lounge:bug",
    });
    expect(parseChainInboxSearch("lounge=1").folder).toBe("lounge");
    expect(parseChainInboxSearch("beta=1")).toEqual({
      folder: "lounge",
      threadId: "beta:program",
    });
    expect(parseChainInboxSearch("team=1").folder).toBe("team");
    expect(parseChainInboxSearch("thread=team:ops")).toEqual({
      folder: "team",
      threadId: "team:ops",
    });
  });

  it("guards compose to people and group folders only", () => {
    expect(canComposeInChainFolder("primary")).toBe(true);
    expect(canComposeInChainFolder("general")).toBe(true);
    expect(canComposeInChainFolder("lounge")).toBe(false);
    expect(canComposeInChainFolder("team")).toBe(false);
    expect(canComposeInChainFolder("vault")).toBe(false);
  });

  it("keeps lounge and team copy Line-native", () => {
    expect(chainFolderHint("lounge")).toBe(II1_LINE_CHAINS_FOLDER_HINT_LOUNGE);
    expect(chainFolderHint("team")).toBe(II1_LINE_CHAINS_FOLDER_HINT_TEAM);
    expect(chainFolderEmptyCopy("team")).toMatch(/staff and admin only/);
  });
});
