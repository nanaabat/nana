/**
 * Line privacy contract (WhatsApp + Slack, not either product).
 *
 * Direct: client E2E (`e2e:v1:`). Server stores ciphertext only.
 * Rooms (lounge, douds, team, group, vault): shared store + at-rest `enc:v1:` when a key
 * exists. The host can decrypt for members. Do not pretend rooms are E2E.
 *
 * Every render path must go through lineDisplayBody / linePreviewBody so
 * reply metadata and envelopes never leak into Slack leftover UIs or lists.
 */

import { isE2eEncryptedBody } from "@/lib/chat/e2e-envelope";
import { splitLineBodyMedia } from "@/lib/ii1/line-attach-media";
import { displayChainBody } from "@/lib/projects/chain-reply";
import type { ChainKind } from "@/lib/projects/line-inbox";
import { dmThreadPreviewLabel } from "@/lib/social/dm-post-link";

export const LINE_AT_REST_PREFIX = "enc:v1:";

export type LineCipherKind = "e2e" | "shared";
export type LineReceipt = "sent" | "seen";

export function lineCipherKind(kind: ChainKind | null | undefined): LineCipherKind {
  return kind === "direct" ? "e2e" : "shared";
}

export function isLineEnvelopeBody(raw: string): boolean {
  const text = String(raw || "");
  return isE2eEncryptedBody(text) || text.startsWith(LINE_AT_REST_PREFIX);
}

/** Visible body in a bubble. Never show envelopes or line-reply prefixes. */
export function lineDisplayBody(raw: string): string {
  const text = String(raw || "");
  if (isLineEnvelopeBody(text)) return "Line";
  return displayChainBody(text);
}

/** Inbox last-line preview. */
export function linePreviewBody(raw: string | null | undefined): string {
  const text = String(raw || "");
  if (isLineEnvelopeBody(text)) return "Line";
  const visible = displayChainBody(text);
  const split = splitLineBodyMedia(visible);
  if (split.media.length > 0) {
    const caption = split.text.replace(/\s+/g, " ").trim();
    if (!caption) return "Photo";
    return caption.length > 72 ? `${caption.slice(0, 72)}…` : caption;
  }
  return dmThreadPreviewLabel(text);
}

/**
 * Own-message ticks.
 * Direct (WhatsApp): Seen when the peer cursor is at or past this Line.
 * Rooms (Slack): Sent only. Unread lives on the room row, not per person ticks.
 */
export function lineReceiptForOwnMessage(input: {
  kind: ChainKind | null | undefined;
  createdAt: string;
  peerReadAt?: string | null;
}): LineReceipt {
  if (input.kind !== "direct") return "sent";
  const created = Date.parse(input.createdAt);
  const seen = Date.parse(String(input.peerReadAt || ""));
  if (!Number.isFinite(created) || !Number.isFinite(seen)) return "sent";
  return seen >= created ? "seen" : "sent";
}
