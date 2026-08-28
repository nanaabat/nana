import { isResendConfigured } from "@/lib/email/resend";
import { chatOpenUrl, sendChatEmailNotify } from "@/lib/email/send-chat-notify";
import { createSocialNotification, type SocialNotificationKind, type SocialNotificationTargetKind } from "@/lib/db/ii1-notifications";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { getProfileByUserId } from "@/lib/db/profiles";

function missingPrefs(message: string): boolean {
  return /user_preferences|does not exist|relation/i.test(message);
}

async function recipientAllowsSystemNotifications(userId: string): Promise<boolean> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return true;
  const { data, error } = await admin
    .from("user_preferences")
    .select("preferences")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) {
    if (missingPrefs(error.message)) return true;
    return true;
  }
  const prefs = data?.preferences;
  if (!prefs || typeof prefs !== "object") return true;
  const flag = (prefs as Record<string, unknown>).system_notifications;
  if (typeof flag === "boolean") return flag;
  return true;
}

async function emailForUserId(userId: string): Promise<string | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  try {
    const { data, error } = await admin.auth.admin.getUserById(userId);
    if (error || !data?.user?.email) return null;
    return data.user.email.trim().toLowerCase();
  } catch {
    return null;
  }
}

const KIND_LABEL: Record<SocialNotificationKind, string> = {
  like: "loved your process",
  save: "saved your process",
  repost: "reposted your process",
  fork: "forked your vault",
  message: "sent you a message",
  comment: "commented on your process",
  comment_reply: "replied to your comment",
  comment_like: "loved your comment",
  collab_invite: "invited you to collab on a post",
  collab_accept: "joined your lane collab",
  process_continue: "continued your process",
  zip_proposed: "proposed a Zip rejoin",
  tag: "tagged you in a process",
  line: "sealed work on a vault you share",
};

export async function notifyEngagementRecipient(input: {
  recipientId: string;
  actorId: string;
  kind: SocialNotificationKind;
  targetId: string;
  targetKind?: SocialNotificationTargetKind;
}): Promise<void> {
  try {
    if (!input.recipientId || !input.actorId || input.recipientId === input.actorId) return;
    if (!input.targetId) return;

    await createSocialNotification({
      recipientId: input.recipientId,
      actorId: input.actorId,
      kind: input.kind,
      targetId: input.targetId,
      targetKind: input.targetKind,
    });

    if (!isResendConfigured()) return;

    const allowed = await recipientAllowsSystemNotifications(input.recipientId);
    if (!allowed) return;

    const [recipientEmail, actorProfile, recipientProfile] = await Promise.all([
      emailForUserId(input.recipientId),
      getProfileByUserId(input.actorId),
      getProfileByUserId(input.recipientId),
    ]);
    if (!recipientEmail) return;

    const actorName =
      actorProfile?.display_name?.trim() ||
      (actorProfile?.handle ? `@${actorProfile.handle}` : "Someone on ESI");
    const handle = recipientProfile?.handle?.trim();
    const openComments =
      input.kind === "comment" ||
      input.kind === "comment_reply" ||
      input.kind === "comment_like";
    const openPath =
      input.kind === "line" || input.targetKind === "line"
        ? `/explore/line?line=${encodeURIComponent(input.targetId)}`
        : input.kind === "message" && input.targetKind === "project"
          ? `/projects/${encodeURIComponent(input.targetId)}?tab=people&line=vault`
        : input.targetKind === "project"
          ? `/projects/${encodeURIComponent(input.targetId)}`
          : handle
            ? `/u/${encodeURIComponent(handle)}#ii1-post-${encodeURIComponent(input.targetId)}${
                openComments ? ":comments" : ""
              }`
            : "/explore/activity";

    const isVaultChainPing = input.kind === "message" && input.targetKind === "project";
    const contextLabel = isVaultChainPing
      ? "wrote on a vault chain you share"
      : (KIND_LABEL[input.kind] ?? "engaged with your work on II.I");
    const isLinePing = input.kind === "line" || input.targetKind === "line";

    await sendChatEmailNotify({
      to: recipientEmail,
      subject: `${actorName} ${contextLabel} on ESI`,
      sender_name: actorName,
      context_label: contextLabel,
      body: isLinePing
        ? "Open Line to see a Seal on a vault you share. Line content stays in the app."
        : isVaultChainPing
          ? "Open the vault chain to read it. Same thread on People and Chains."
        : "Open II.I to see the activity on your profile.",
      open_url: chatOpenUrl(openPath),
      open_label: isLinePing ? "Open Line" : isVaultChainPing ? "Open vault chain" : "View activity",
    });
  } catch (err) {
    console.error(
      "[engagement-notify] failed",
      err instanceof Error ? err.message : err,
    );
  }
}