import { describe, expect, it } from "vitest";
import {
  chainChannelLabel,
  cleanChainDisplayName,
} from "@/lib/projects/chain-display-name";
import {
  loungeChainThreadId,
  loungeChannelForChainId,
  parseLoungeChainThreadId,
  parseTeamChainThreadId,
  teamChainThreadId,
} from "@/lib/projects/line-inbox";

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
