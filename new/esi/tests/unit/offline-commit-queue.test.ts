import { describe, expect, it } from "vitest";
import { createOfflineCommitQueue } from "@/lib/desktop/offline-commit-queue";

describe("offline-commit-queue", () => {
  it("queues while offline and flushes when online", async () => {
    let t = 1_000;
    const q = createOfflineCommitQueue(() => t);
    q.setNetwork(false);
    q.enqueue({
      projectId: "proj_1",
      filePath: "C:/work/a.3dm",
      contentHash: "sha256:abc",
      byteLength: 12,
      mtimeMs: t,
    });
    expect(q.pendingCount()).toBe(1);
    expect(q.statusLine()).toBe("Offline. 1 change waiting");
    expect(await q.flush(async () => {})).toBe(0);

    q.setNetwork(true);
    let sent = 0;
    const flushed = await q.flush(async () => {
      sent += 1;
    });
    expect(flushed).toBe(1);
    expect(sent).toBe(1);
    expect(q.pendingCount()).toBe(0);
  });

  it("backs off failed flush attempts", async () => {
    let t = 5_000;
    const q = createOfflineCommitQueue(() => t);
    const intent = q.enqueue({
      projectId: "proj_1",
      filePath: "C:/work/b.3dm",
      contentHash: "sha256:def",
      byteLength: 3,
      mtimeMs: t,
    });
    await q.flush(async () => {
      throw new Error("network down");
    });
    expect(q.pendingCount()).toBe(1);
    expect(q.ready(t).length).toBe(0);
    expect(q.ready(t + 2_000).some((i) => i.id === intent.id)).toBe(true);
  });
});
