/**
 * Desk offline commit queue (Wave 7).
 * Queues commit intents when the network is unavailable; flush when online.
 * Spec: docs/esi-mvp-sync-client-state-machine.md §8
 */

export type OfflineCommitIntent = {
  id: string;
  projectId: string;
  filePath: string;
  contentHash: string;
  byteLength: number;
  mtimeMs: number;
  messageDraft?: string;
  enqueuedAt: string;
  attempts: number;
  nextRetryAt: string;
  lastError?: string;
};

export type OfflineCommitQueueSnapshot = {
  status: "online" | "offline" | "flushing";
  intents: OfflineCommitIntent[];
};

const BACKOFF_MS = [2_000, 5_000, 10_000, 30_000] as const;

export function createOfflineCommitQueue(now: () => number = () => Date.now()) {
  let status: OfflineCommitQueueSnapshot["status"] = "online";
  const byId = new Map<string, OfflineCommitIntent>();

  function snapshot(): OfflineCommitQueueSnapshot {
    return {
      status,
      intents: [...byId.values()].sort((a, b) =>
        a.enqueuedAt.localeCompare(b.enqueuedAt),
      ),
    };
  }

  function setNetwork(online: boolean) {
    status = online ? (byId.size > 0 ? "flushing" : "online") : "offline";
  }

  function enqueue(input: {
    projectId: string;
    filePath: string;
    contentHash: string;
    byteLength: number;
    mtimeMs: number;
    messageDraft?: string;
  }): OfflineCommitIntent {
    const id = `oci_${now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    const intent: OfflineCommitIntent = {
      id,
      projectId: input.projectId,
      filePath: input.filePath,
      contentHash: input.contentHash,
      byteLength: input.byteLength,
      mtimeMs: input.mtimeMs,
      messageDraft: input.messageDraft,
      enqueuedAt: new Date(now()).toISOString(),
      attempts: 0,
      nextRetryAt: new Date(now()).toISOString(),
    };
    byId.set(id, intent);
    if (status === "online") status = "flushing";
    return intent;
  }

  function pendingCount(): number {
    return byId.size;
  }

  function statusLine(): string {
    const n = byId.size;
    if (n <= 0) return "";
    return n === 1
      ? "Offline. 1 change waiting"
      : `Offline. ${n} changes waiting`;
  }

  function ready(at = now()): OfflineCommitIntent[] {
    return snapshot().intents.filter(
      (i) => Date.parse(i.nextRetryAt) <= at,
    );
  }

  function markAttempt(id: string, error?: string) {
    const intent = byId.get(id);
    if (!intent) return;
    const delay = BACKOFF_MS[Math.min(intent.attempts, BACKOFF_MS.length - 1)];
    intent.attempts += 1;
    intent.lastError = error;
    intent.nextRetryAt = new Date(now() + delay).toISOString();
  }

  function remove(id: string) {
    byId.delete(id);
    if (byId.size === 0 && status === "flushing") status = "online";
  }

  /**
   * Flush ready intents via `send`. Returns number succeeded.
   * `send` should throw on network failure.
   */
  async function flush(
    send: (intent: OfflineCommitIntent) => Promise<void>,
  ): Promise<number> {
    if (status === "offline") return 0;
    status = "flushing";
    let ok = 0;
    for (const intent of ready()) {
      try {
        await send(intent);
        remove(intent.id);
        ok += 1;
      } catch (err) {
        markAttempt(
          intent.id,
          err instanceof Error ? err.message : String(err),
        );
      }
    }
    if (byId.size === 0) status = "online";
    return ok;
  }

  return {
    snapshot,
    setNetwork,
    enqueue,
    pendingCount,
    statusLine,
    ready,
    markAttempt,
    remove,
    flush,
  };
}

export type OfflineCommitQueue = ReturnType<typeof createOfflineCommitQueue>;
