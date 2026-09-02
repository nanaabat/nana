import { MAX_MENTIONS_PER_MESSAGE, parseMentionHandles } from "@/lib/chat/mentions";

export class ChatMessageValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ChatMessageValidationError";
  }
}

export function sanitizeChatMessageBody(
  raw: string,
  maxLength = 4000,
  opts?: { allowEmpty?: boolean },
): string {
  const text = raw
    .replace(/\0/g, "")
    .replace(/\r\n/g, "\n")
    .trim();

  if (!text) {
    if (opts?.allowEmpty) return "";
    throw new ChatMessageValidationError("Message cannot be empty");
  }

  // Client E2E envelopes are longer base64url blobs; allow a higher cap.
  const e2e = text.startsWith("e2e:v1:");
  const cap = e2e ? Math.max(maxLength, 16_000) : maxLength;
  if (text.length > cap) {
    throw new ChatMessageValidationError(`Message is too long (max ${cap} characters)`);
  }

  if (!e2e) {
    const mentions = parseMentionHandles(text);
    if (mentions.length > MAX_MENTIONS_PER_MESSAGE) {
      throw new ChatMessageValidationError(`Too many @mentions (max ${MAX_MENTIONS_PER_MESSAGE})`);
    }
  }

  return text;
}
