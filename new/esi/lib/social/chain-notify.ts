import { createSocialNotification } from "@/lib/db/ii1-notifications";
import { listAcceptedGroupMemberIds } from "@/lib/db/group-chains";

export async function notifyGroupChainInvitees(input: {
  threadId: string;
  actorId: string;
  invitedUserIds: string[];
}): Promise<void> {
  await Promise.all(
    input.invitedUserIds
      .filter((id) => id && id !== input.actorId)
      .map((recipientId) =>
        createSocialNotification({
          recipientId,
          actorId: input.actorId,
          kind: "message",
          targetId: input.threadId,
          targetKind: "chain_request",
        }).catch(() => null),
      ),
  );
}

export async function notifyGroupChainRecipients(input: {
  threadId: string;
  actorId: string;
}): Promise<void> {
  const members = await listAcceptedGroupMemberIds(input.threadId, input.actorId);
  await Promise.all(
    members.map((recipientId) =>
      createSocialNotification({
        recipientId,
        actorId: input.actorId,
        kind: "message",
        targetId: input.threadId,
        targetKind: "group_chain",
      }).catch(() => null),
    ),
  );
}
