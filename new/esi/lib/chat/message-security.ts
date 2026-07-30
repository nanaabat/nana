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
  if (text.length > maxLength) {
    throw new ChatMessageValidationError(`Message is too long (max ${maxLength} characters)`);
  }

  const mentions = parseMentionHandles(text);
  if (mentions.length > MAX_MENTIONS_PER_MESSAGE) {
    throw new ChatMessageValidationError(`Too many @mentions (max ${MAX_MENTIONS_PER_MESSAGE})`);
  }

  return text;
}
