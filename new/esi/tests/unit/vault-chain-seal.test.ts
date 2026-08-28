import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createVaultChatMessage: vi.fn().mockResolvedValue({ id: "msg-1" }),
  createShippedLine: vi.fn().mockResolvedValue({ id: "line-1" }),
  notifyEngagementRecipient: vi.fn().mockResolvedValue(undefined),
  getProfileByUserId: vi.fn().mockResolvedValue({ handle: "maya" }),
  project: {
    visibility: "private",
    ownerId: "owner-1",
    collabIds: ["collab-1", "user-1"],
  },
}));

vi.mock("@/lib/db/vault-chat", () => ({
  createVaultChatMessage: mocks.createVaultChatMessage,
}));

vi.mock("@/lib/db/ii1-lines", () => ({
  createShippedLine: mocks.createShippedLine,
}));

vi.mock("@/lib/social/engagement-notify", () => ({
  notifyEngagementRecipient: mocks.notifyEngagementRecipient,
}));

vi.mock("@/lib/db/profiles", () => ({
  getProfileByUserId: mocks.getProfileByUserId,
}));

vi.mock("@/lib/db/service-role", () => ({
  createSupabaseServiceRoleClient: () => ({
    from: (table: string) => ({
      select: () => ({
        eq: (col: string) => {
          if (table === "projects" && col === "id") {
            return {
              maybeSingle: async () => ({
                data: {
                  id: "vault-1",
                  owner_id: mocks.project.ownerId,
                  visibility: mocks.project.visibility,
                  slug: "massing",
                },
                error: null,
              }),
            };
          }
          if (table === "projects" && col === "owner_id") {
            return Promise.resolve({ data: [{ id: "vault-1" }], error: null });
          }
          if (table === "project_collaborators") {
            return Promise.resolve({
              data: mocks.project.collabIds.map((user_id) => ({ user_id })),
              error: null,
            });
          }
          return Promise.resolve({ data: [], error: null });
        },
      }),
    }),
  }),
}));

import {
  postVaultSealToGroupChain,
  vaultSealLineVisibility,
  vaultSealWorkPath,
  vaultProjectIdFromLineBody,
} from "@/lib/projects/vault-chain-seal";
import { activityHrefForNotification } from "@/lib/social/activity-href";

const actor = {
  id: "user-1",
  email: "maya@example.com",
  user_metadata: { name: "Maya" },
} as import("@supabase/supabase-js").User;

describe("vault seal chain hook", () => {
  beforeEach(() => {
    mocks.createVaultChatMessage.mockClear();
    mocks.createShippedLine.mockClear();
    mocks.notifyEngagementRecipient.mockClear();
    mocks.project.visibility = "private";
    mocks.project.ownerId = "owner-1";
    mocks.project.collabIds = ["collab-1", "user-1"];
    mocks.createShippedLine.mockResolvedValue({ id: "line-1" });
  });

  it("posts seal ping to vault group chain", async () => {
    await postVaultSealToGroupChain({
      projectId: "vault-1",
      actor,
      sheetKey: "massing.3dm",
      sealLabel: "Facade pass",
      laneKey: "main",
    });

    expect(mocks.createVaultChatMessage).toHaveBeenCalledWith(
      "vault-1",
      expect.objectContaining({ id: "user-1" }),
      expect.objectContaining({
        body: expect.stringMatching(/Maya sealed massing\.3dm: Facade pass/),
      }),
    );
  });

  it("ships a vault-visibility Line and notifies other members on a private vault", async () => {
    await postVaultSealToGroupChain({
      projectId: "vault-1",
      actor,
      sheetKey: "massing.3dm",
      sealLabel: "Facade pass",
      laneKey: "main",
    });

    expect(mocks.createShippedLine).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "user-1",
        expiryMode: "until_archived",
        visibility: "vault",
        body: expect.stringMatching(/\/projects\/vault-1\?tab=people&line=vault/),
      }),
    );
    expect(mocks.notifyEngagementRecipient).toHaveBeenCalledTimes(2);
    expect(mocks.notifyEngagementRecipient).toHaveBeenCalledWith(
      expect.objectContaining({
        recipientId: "collab-1",
        actorId: "user-1",
        kind: "line",
        targetId: "line-1",
        targetKind: "line",
      }),
    );
    expect(mocks.notifyEngagementRecipient).toHaveBeenCalledWith(
      expect.objectContaining({ recipientId: "owner-1" }),
    );
    expect(mocks.notifyEngagementRecipient).not.toHaveBeenCalledWith(
      expect.objectContaining({ recipientId: "user-1" }),
    );
  });

  it("ships a public Line when the vault is public", async () => {
    mocks.project.visibility = "public";
    await postVaultSealToGroupChain({
      projectId: "vault-1",
      actor,
      sheetKey: "massing.3dm",
      sealLabel: "Facade pass",
    });

    expect(mocks.createShippedLine).toHaveBeenCalledWith(
      expect.objectContaining({
        visibility: "public",
        body: expect.stringMatching(/\/u\/maya\/massing/),
      }),
    );
  });

  it("does not throw when Line fan-out fails", async () => {
    mocks.createShippedLine.mockRejectedValueOnce(new Error("Lines tables not migrated yet"));
    await expect(
      postVaultSealToGroupChain({
        projectId: "vault-1",
        actor,
        sheetKey: "massing.3dm",
      }),
    ).resolves.toBeUndefined();
    expect(mocks.createVaultChatMessage).toHaveBeenCalled();
  });

  it("maps vault visibility and work path helpers", () => {
    expect(vaultSealLineVisibility("public")).toBe("public");
    expect(vaultSealLineVisibility("private")).toBe("vault");
    expect(vaultSealLineVisibility("unlisted")).toBe("vault");
    expect(vaultSealWorkPath({ projectId: "vault-1", vaultVisibility: "private" })).toBe(
      "/projects/vault-1?tab=people&line=vault",
    );
    expect(
      vaultProjectIdFromLineBody("Maya sealed it\n/projects/vault-1?tab=people&line=vault"),
    ).toBe("vault-1");
    expect(
      activityHrefForNotification({
        kind: "line",
        targetId: "line-1",
        targetKind: "line",
        recipientHandle: "maya",
      }),
    ).toBe("/explore/line?line=line-1");
    expect(
      activityHrefForNotification({
        kind: "message",
        targetId: "vault-1",
        targetKind: "project",
        recipientHandle: "maya",
      }),
    ).toBe("/projects/vault-1?tab=people&line=vault");
  });

  it("wires GOS seal respond() to the vault chain hook", () => {
    const src = readFileSync(
      join(dirname(fileURLToPath(import.meta.url)), "../../app/api/gos/seal/route.ts"),
      "utf8",
    );
    expect(src).toMatch(/postVaultSealToGroupChain/);
    expect(src).toMatch(/createGosMoment/);
  });
});
