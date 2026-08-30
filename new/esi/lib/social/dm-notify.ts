import { isResendConfigured } from "@/lib/email/resend";
import { chatOpenUrl, sendChatEmailNotify } from "@/lib/email/send-chat-notify";
import { createSocialNotification } from "@/lib/db/ii1-notifications";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { getProfileByUserId } from "@/lib/db/profiles";
import { getDmThreadParticipantStatus } from "@/lib/db/esi-dms";
import { chainPrimaryAlertCopy, chainRequestAlertCopy } from "@/lib/projects/line-inbox";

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

async function peerUserIdForThread(threadId: string, senderId: string): Promise<string | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const { data, error } = await admin
    .from("esi_dm_threads")
    .select("user_a, user_b")
    .eq("id", threadId)
    .maybeSingle();
  if (error || !data) return null;
  if (String(data.user_a) === senderId) return String(data.user_b);
  if (String(data.user_b) === senderId) return String(data.user_a);
  return null;
}

/**
 * Notify the DM peer after a durable insert: private in-app activity row + opaque email.
 * Never includes message body. Safe to call from `after()`.
 */
export async function notifyPlatformDmRecipient(input: {
  threadId: string;
  senderId: string;
}): Promise<void> {
  try {
    const peerId = await peerUserIdForThread(input.threadId, input.senderId);
    if (!peerId || peerId === input.senderId) return;

    const peerState = await getDmThreadParticipantStatus(input.threadId, peerId);
    const isRequest = peerState?.memberStatus === "pending" || peerState?.memberStatus === "hidden";
    const targetKind = isRequest ? "chain_request" : "dm_thread";
    const contextLabel = isRequest ? chainRequestAlertCopy() : chainPrimaryAlertCopy();

    await createSocialNotification({
      recipientId: peerId,
      actorId: input.senderId,
      kind: "message",
      targetId: input.threadId,
      targetKind,
    });

    if (!isResendConfigured()) return;

    const allowed = await recipientAllowsSystemNotifications(peerId);
    if (!allowed) return;

    const [peerEmail, senderProfile] = await Promise.all([
      emailForUserId(peerId),
      getProfileByUserId(input.senderId),
    ]);
    if (!peerEmail) return;

    const senderName =
      senderProfile?.display_name?.trim() ||
      (senderProfile?.handle ? `@${senderProfile.handle}` : "Someone on ESI");
    const handle = senderProfile?.handle?.trim();
    const openPath = handle
      ? `/explore/line?surface=inbox&peer=${encodeURIComponent(handle)}`
      : "/explore/line?surface=inbox";

    await sendChatEmailNotify({
      to: peerEmail,
      subject: isRequest ? `You have a chain request on ESI` : `You have a new Line on ESI`,
      sender_name: senderName,
      context_label: contextLabel,
      body: isRequest
        ? "Open Hidden requests in Chains to accept or hide it. Line content stays private."
        : "Open Chains to read it. Line content stays private.",
      open_url: chatOpenUrl(openPath),
      open_label: isRequest ? "Open request" : "Open Chains",
    });
  } catch (err) {
    console.error(
      "[dm-notify] failed",
      err instanceof Error ? err.message : err,
    );
  }
}
