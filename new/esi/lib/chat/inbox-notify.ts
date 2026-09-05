import { displayNameFromEmail } from "@/lib/admin/team-chat-channels";
import { isResendConfigured } from "@/lib/email/resend";
import { chatOpenUrl, sendChatEmailNotify } from "@/lib/email/send-chat-notify";
import { loungeChainInboxHref, teamChainInboxHref } from "@/lib/projects/line";

export async function notifyBetaLoungeDmRecipient(input: {
  dm_thread_id: string;
  sender_email: string;
  sender_name: string;
  body: string;
  peer_email: string;
  is_reply: boolean;
}): Promise<void> {
  if (!isResendConfigured()) return;

  const peer = input.peer_email.trim().toLowerCase();
  const sender = input.sender_email.trim().toLowerCase();
  if (!peer || peer === sender) return;

  const preview = input.body.slice(0, 80);
  await sendChatEmailNotify({
    to: peer,
    subject: input.is_reply
      ? `Reply from ${input.sender_name} Beta Lounge`
      : `New message from ${input.sender_name} Beta Lounge`,
    sender_name: input.sender_name,
    context_label: "Private message in Beta Lounge",
    body: input.body,
    open_url: chatOpenUrl(loungeChainInboxHref()),
    open_label: "Open Lounge Line",
  }).catch(() => undefined);
}

export async function notifyTeamChatRecipient(input: {
  recipient_email: string;
  sender_email: string;
  sender_name: string;
  body: string;
  context_label: string;
  is_dm: boolean;
  is_reply: boolean;
}): Promise<void> {
  if (!isResendConfigured()) return;

  const to = input.recipient_email.trim().toLowerCase();
  const sender = input.sender_email.trim().toLowerCase();
  if (!to || to === sender) return;

  const subject = input.is_dm
    ? input.is_reply
      ? `Reply from ${input.sender_name} Team chat`
      : `New team DM from ${input.sender_name}`
    : `Reply in ${input.context_label} Team chat`;

  await sendChatEmailNotify({
    to,
    subject,
    sender_name: input.sender_name,
    context_label: input.context_label,
    body: input.body,
    open_url: chatOpenUrl(teamChainInboxHref()),
    open_label: "Open Team Line",
  }).catch(() => undefined);
}

export function senderDisplayName(email: string, isStaff?: boolean): string {
  if (isStaff) return "Esi team";
  return displayNameFromEmail(email);
}

export async function notifyMentionRecipient(input: {
  surface: "beta_lounge" | "team_chat";
  recipient_email: string;
  sender_email: string;
  sender_name: string;
  feed_key: string;
  body: string;
}): Promise<void> {
  if (!isResendConfigured()) return;

  const to = input.recipient_email.trim().toLowerCase();
  const sender = input.sender_email.trim().toLowerCase();
  if (!to || to === sender) return;

  const path =
    input.surface === "beta_lounge" ? loungeChainInboxHref() : teamChainInboxHref();
  const label =
    input.feed_key.startsWith("dm:") ? "Direct message" : `#${input.feed_key.replace(/^custom:/, "")}`;

  await sendChatEmailNotify({
    to,
    subject: `${input.sender_name} mentioned you in ${label}`,
    sender_name: input.sender_name,
    context_label: `Mention in ${label}`,
    body: input.body,
    open_url: chatOpenUrl(path),
    open_label: input.surface === "beta_lounge" ? "Open Lounge Line" : "Open Team Line",
  }).catch(() => undefined);
}
