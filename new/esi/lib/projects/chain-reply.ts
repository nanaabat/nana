/**
 * Quote-reply linking inside a chain thread (Instagram-style swipe-to-reply).
 * Stored as a body prefix so vault, lounge, and group stores can link without a column,
 * and as reply_to_message_id on DMs / groups / vault when migrated.
 */

export type ChainReplyQuote = {
  messageId: string;
  authorLabel: string;
  snippet: string;
  body: string;
};

const REPLY_ID = "line-reply:";
const REPLY_FROM = "line-reply-from:";
const REPLY_SNIPPET = "line-reply-snippet:";

export function snippetFromChainBody(body: string, max = 72): string {
  const one = String(body || "").replace(/\s+/g, " ").trim();
  if (!one) return "Message";
  return one.length > max ? `${one.slice(0, max)}…` : one;
}

export function encodeChainReply(input: {
  messageId: string;
  authorLabel?: string;
  snippet?: string;
  body: string;
}): string {
  const id = String(input.messageId || "").trim();
  const rest = String(input.body || "").replace(/^\uFEFF/, "");
  if (!id) return rest;
  const lines = [`${REPLY_ID}${id}`];
  const from = String(input.authorLabel || "").trim();
  const snippet = String(input.snippet || "").trim();
  if (from) lines.push(`${REPLY_FROM}${from.slice(0, 80)}`);
  if (snippet) lines.push(`${REPLY_SNIPPET}${snippet.slice(0, 120)}`);
  return `${lines.join("\n")}\n${rest}`;
}

export function parseChainReply(raw: string): ChainReplyQuote | null {
  const text = String(raw || "");
  const lines = text.split("\n");
  let messageId = "";
  let authorLabel = "";
  let snippet = "";
  const rest: string[] = [];
  for (const line of lines) {
    if (!messageId && line.startsWith(REPLY_ID)) {
      messageId = line.slice(REPLY_ID.length).trim();
      continue;
    }
    if (line.startsWith(REPLY_FROM)) {
      authorLabel = line.slice(REPLY_FROM.length).trim();
      continue;
    }
    if (line.startsWith(REPLY_SNIPPET)) {
      snippet = line.slice(REPLY_SNIPPET.length).trim();
      continue;
    }
    rest.push(line);
  }
  if (!messageId) return null;
  const body = rest.join("\n").replace(/^\n/, "");
  return {
    messageId,
    authorLabel: authorLabel || "Message",
    snippet: snippet || snippetFromChainBody(body),
    body,
  };
}

export function displayChainBody(raw: string): string {
  return parseChainReply(raw)?.body ?? raw;
}

/** True when the log is scrolled up enough to show the jump-to-bottom control. */
export function chainLogNeedsJump(input: {
  scrollTop: number;
  scrollHeight: number;
  clientHeight: number;
}, thresholdPx = 96): boolean {
  const gap = input.scrollHeight - input.scrollTop - input.clientHeight;
  return gap > thresholdPx;
}
