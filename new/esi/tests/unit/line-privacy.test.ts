import { describe, expect, it } from "vitest";
import { E2E_BODY_PREFIX } from "@/lib/chat/e2e-envelope";
import {
  lineCipherKind,
  lineDisplayBody,
  linePreviewBody,
  lineReceiptForOwnMessage,
} from "@/lib/chat/line-privacy";
import { encodeChainReply } from "@/lib/projects/chain-reply";

describe("Line privacy contract", () => {
  it("keeps E2E on Direct and shared cipher on rooms", () => {
    expect(lineCipherKind("direct")).toBe("e2e");
    expect(lineCipherKind("lounge")).toBe("shared");
    expect(lineCipherKind("douds")).toBe("shared");
    expect(lineCipherKind("team")).toBe("shared");
    expect(lineCipherKind("group")).toBe("shared");
    expect(lineCipherKind("vault")).toBe("shared");
  });

  it("never shows envelopes or reply metadata", () => {
    expect(lineDisplayBody(`${E2E_BODY_PREFIX}abc.def`)).toBe("Line");
    expect(lineDisplayBody("enc:v1:iv.payload")).toBe("Line");
    const packed = encodeChainReply({
      messageId: "m1",
      authorLabel: "Ada",
      snippet: "hello",
      body: "This has been fixed!",
    });
    expect(lineDisplayBody(packed)).toBe("This has been fixed!");
    expect(linePreviewBody(packed)).toBe("This has been fixed!");
    expect(linePreviewBody(`${E2E_BODY_PREFIX}abc`)).toBe("Line");
    expect(linePreviewBody("/api/moments/media?id=photo")).toBe("Photo");
    expect(linePreviewBody("Look\n/api/moments/media?id=photo")).toBe("Look");
  });

  it("marks Direct Seen only when the peer cursor passes the Line", () => {
    expect(
      lineReceiptForOwnMessage({
        kind: "direct",
        createdAt: "2026-09-05T12:00:00.000Z",
        peerReadAt: "2026-09-05T12:01:00.000Z",
      }),
    ).toBe("seen");
    expect(
      lineReceiptForOwnMessage({
        kind: "direct",
        createdAt: "2026-09-05T12:00:00.000Z",
        peerReadAt: "2026-09-05T11:59:00.000Z",
      }),
    ).toBe("sent");
    expect(
      lineReceiptForOwnMessage({
        kind: "lounge",
        createdAt: "2026-09-05T12:00:00.000Z",
        peerReadAt: "2026-09-05T13:00:00.000Z",
      }),
    ).toBe("sent");
  });
});
