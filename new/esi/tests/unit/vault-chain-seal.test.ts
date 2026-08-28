import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db/vault-chat", () => ({
  createVaultChatMessage: vi.fn().mockResolvedValue({ id: "msg-1" }),
}));

describe("vault seal chain hook", () => {
  it("posts seal ping to vault group chain", async () => {
    const { createVaultChatMessage } = await import("@/lib/db/vault-chat");
    const { postVaultSealToGroupChain } = await import("@/lib/projects/vault-chain-seal");

    await postVaultSealToGroupChain({
      projectId: "vault-1",
      actor: {
        id: "user-1",
        email: "maya@example.com",
        user_metadata: { name: "Maya" },
      } as import("@supabase/supabase-js").User,
      sheetKey: "massing.3dm",
      sealLabel: "Facade pass",
      laneKey: "main",
    });

    expect(createVaultChatMessage).toHaveBeenCalledWith(
      "vault-1",
      expect.objectContaining({ id: "user-1" }),
      expect.objectContaining({
        body: expect.stringMatching(/Maya sealed massing\.3dm: Facade pass/),
      })
    );
  });
});
