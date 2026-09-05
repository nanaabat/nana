import { describe, expect, it } from "vitest";
import {
  assertLineBody,
  computeLineExpiresAt,
  formatLineFeedTime,
  formatShippedLineMeta,
  II1_LINE_24H_MS,
  II1_LINE_CHAINS_COMPOSE_LABEL,
  II1_LINE_CHAINS_COMPOSE_PLACEHOLDER,
  II1_LINE_CHAINS_EMPTY_PANE,
  II1_LINE_CHAINS_ENCRYPTED,
  II1_LINE_CHAINS_FOLDER_REQUESTS,
  II1_LINE_CHAINS_FOLDER_TEAM,
  chainFolderHint,
  II1_LINE_COMPOSE_LABEL,
  II1_LINE_HOME_LABEL,
  II1_LINE_MAX_CHARS,
  II1_LINE_ADDON_VERB,
  II1_LINE_REPLY_VERB,
  II1_LINE_VERB,
  isLineActive,
  isIi1LineUserVisibility,
  isIi1LineVisibility,
  lineRemainingMs,
  parseIi1LineSurface,
} from "@/lib/ii1/shipped-lines";

describe("shipped Lines expiry helpers", () => {
  const created = new Date("2026-08-27T12:00:00.000Z");

  it("sets expires_at for 24h and null for until_archived", () => {
    expect(computeLineExpiresAt("24h", created)).toBe(
      new Date(created.getTime() + II1_LINE_24H_MS).toISOString(),
    );
    expect(computeLineExpiresAt("until_archived", created)).toBeNull();
  });

  it("treats 24h Lines as inactive after expires_at", () => {
    const expiresAt = computeLineExpiresAt("24h", created)!;
    const active = {
      expiryMode: "24h" as const,
      expiresAt,
      archivedAt: null,
    };
    expect(isLineActive(active, new Date(created.getTime() + 1000))).toBe(true);
    expect(isLineActive(active, new Date(new Date(expiresAt).getTime() + 1))).toBe(false);
  });

  it("keeps until_archived Lines active until archived", () => {
    const open = {
      expiryMode: "until_archived" as const,
      expiresAt: null,
      archivedAt: null,
    };
    const archived = { ...open, archivedAt: "2026-08-28T00:00:00.000Z" };
    expect(isLineActive(open, created)).toBe(true);
    expect(isLineActive(archived, created)).toBe(false);
  });

  it("reports remaining ms for active 24h Lines only", () => {
    const expiresAt = computeLineExpiresAt("24h", created)!;
    const line = {
      expiryMode: "24h" as const,
      expiresAt,
      archivedAt: null,
    };
    const mid = new Date(created.getTime() + II1_LINE_24H_MS / 2);
    expect(lineRemainingMs(line, mid)).toBe(II1_LINE_24H_MS / 2);
    expect(
      lineRemainingMs(
        { expiryMode: "until_archived", expiresAt: null, archivedAt: null },
        mid,
      ),
    ).toBeNull();
  });

  it("enforces body length", () => {
    expect(assertLineBody("  hello  ")).toBe("hello");
    expect(() => assertLineBody("   ")).toThrow(/empty/i);
    expect(() => assertLineBody("x".repeat(II1_LINE_MAX_CHARS + 1))).toThrow(/too long/i);
  });

  it("formats shipped Line meta labels", () => {
    const expiresAt = computeLineExpiresAt("24h", created)!;
    expect(
      formatShippedLineMeta(
        { expiryMode: "24h", expiresAt, archivedAt: null, active: true },
        new Date(created.getTime() + 1000),
      ),
    ).toMatch(/Expires in ~/);
    expect(
      formatShippedLineMeta({
        expiryMode: "until_archived",
        expiresAt: null,
        archivedAt: null,
        active: true,
      }),
    ).toBe("Until archived");
    expect(
      formatShippedLineMeta({
        expiryMode: "24h",
        expiresAt,
        archivedAt: "2026-08-28T00:00:00.000Z",
      }),
    ).toBe("Archived");
  });

  it("parses Line surface query values", () => {
    expect(parseIi1LineSurface("lines")).toBe("lines");
    expect(parseIi1LineSurface("yours")).toBe("yours");
    expect(parseIi1LineSurface("mine")).toBe("yours");
    expect(parseIi1LineSurface("inbox")).toBe("inbox");
    expect(parseIi1LineSurface("chats")).toBe("inbox");
    expect(parseIi1LineSurface("messages")).toBe("inbox");
    expect(parseIi1LineSurface(null)).toBe("lines");
  });

  it("exposes II.I-native Line vocabulary", () => {
    expect(II1_LINE_VERB).toBe("Drop");
    expect(II1_LINE_COMPOSE_LABEL).toBe("Drop a Line");
    expect(II1_LINE_REPLY_VERB).toBe("Seal");
    expect(II1_LINE_ADDON_VERB).toBe("Add on");
    expect(II1_LINE_HOME_LABEL).toBe("Ladder");
  });

  it("formats relative feed timestamps", () => {
    const now = new Date("2026-08-27T15:00:00.000Z");
    expect(formatLineFeedTime("2026-08-27T14:50:00.000Z", now)).toBe("10m");
    expect(formatLineFeedTime("2026-08-27T14:59:30.000Z", now)).toBe("now");
    expect(formatLineFeedTime("2026-08-26T15:00:00.000Z", now)).toBe("1d");
  });

  it("keeps vault visibility server-only", () => {
    expect(isIi1LineVisibility("vault")).toBe(true);
    expect(isIi1LineUserVisibility("vault")).toBe(false);
    expect(isIi1LineUserVisibility("public")).toBe(true);
    expect(isIi1LineUserVisibility("followers")).toBe(true);
  });

  it("exposes Chains-native vocabulary", () => {
    expect(II1_LINE_CHAINS_COMPOSE_LABEL).toBe("Continue the chain");
    expect(II1_LINE_CHAINS_COMPOSE_PLACEHOLDER).toBe("Continue the chain…");
    expect(II1_LINE_CHAINS_EMPTY_PANE).toBe("Open a chain to keep the next moments linked.");
    expect(II1_LINE_CHAINS_ENCRYPTED).toBe("Chain");
    expect(II1_LINE_CHAINS_FOLDER_REQUESTS).toBe("Hidden");
    expect(II1_LINE_CHAINS_FOLDER_TEAM).toBe("Team");
    expect(chainFolderHint("lounge")).toMatch(/Beta rooms/);
    expect(chainFolderHint("team")).toMatch(/Staff rooms/);
  });
});
