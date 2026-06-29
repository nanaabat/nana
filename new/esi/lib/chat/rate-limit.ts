const buckets = new Map<string, number[]>();

export class ChatRateLimitError extends Error {
  constructor() {
    super("Too many messages — please wait a moment.");
    this.name = "ChatRateLimitError";
  }
}

export function assertChatRateLimit(userKey: string, maxPerMinute = 40): void {
  const now = Date.now();
  const hits = (buckets.get(userKey) ?? []).filter((t) => now - t < 60_000);
  if (hits.length >= maxPerMinute) throw new ChatRateLimitError();
  hits.push(now);
  buckets.set(userKey, hits);
}
