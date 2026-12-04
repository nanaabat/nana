import { env } from "@/config/env";
import { productReplyTo } from "@/lib/config/doud-domain-env";
import { ESI_BETA_ZOOM } from "@/lib/beta/esi-zoom";
import { firstNameForGreeting } from "@/lib/email/greeting-name";
import {
  emailCta,
  escHtml,
  renderEsiEmail,
  withEmailSocialText,
} from "@/lib/email/layout";
import { sendResendEmail } from "@/lib/email/resend";
import { buildKickoffIcs } from "@/lib/scheduling/kickoff-ics";

export type JoinBetaZoomInviteInput = {
  name: string;
  email: string;
  kickoffStartsAt: string;
  kickoffEndsAt: string;
  bookingId: string;
  phone?: string | null;
};

function formatKickoff(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: env.ESI_BETA_SCHEDULER_TIMEZONE?.trim() || "America/New_York",
  });
}

/** Zoom invitation for the Esi beta kickoff. */
export async function sendJoinBetaZoomInvite(input: JoinBetaZoomInviteInput) {
  const when = formatKickoff(input.kickoffStartsAt);
  const z = ESI_BETA_ZOOM;
  const firstName = firstNameForGreeting(input.name, input.email);

  const subject = `Zoom invite: ${z.topic} · ${when} ET`;

  const text = withEmailSocialText(`Hi ${firstName},

You're invited to the Esi beta kickoff.

Topic: ${z.topic}
Your kickoff: ${when} ET

Join Zoom Meeting
${z.joinUrl}

Meeting ID: ${z.meetingIdDisplay}

Meeting chat: ${z.chatUrl}

A calendar invite (.ics) is attached.
${input.phone ? `\nWe have your number for reminders: ${input.phone}\n` : ""}
See you there,
Esi`);

  const bodyHtml = `
  <p style="margin:0 0 16px;">Hi ${escHtml(firstName)},</p>
  <p style="margin:0 0 16px;">You're invited to the Esi beta kickoff.</p>
  <p style="margin:0 0 16px;"><strong>Topic:</strong> ${escHtml(z.topic)}<br/>
  <strong>Your kickoff:</strong> ${escHtml(when)} ET</p>
  <p style="margin:0 0 16px;">${emailCta(z.joinUrl, "Join Zoom Meeting")}</p>
  <p style="margin:0 0 16px;"><strong>Meeting ID:</strong> ${escHtml(z.meetingIdDisplay)}</p>
  <p style="margin:0 0 16px;font-size:14px;color:#6b6b6b;">A calendar file is attached. Open it to add this kickoff.</p>
  ${
    input.phone
      ? `<p style="margin:0;font-size:14px;color:#6b6b6b;">We'll use ${escHtml(input.phone)} for text reminders before the call.</p>`
      : ""
  }`;

  const html = renderEsiEmail({
    eyebrow: "Esi · Zoom invite",
    title: "You are invited",
    bodyHtml,
  });

  const ics = buildKickoffIcs({
    uid: input.bookingId,
    name: input.name,
    email: input.email,
    startsAt: input.kickoffStartsAt,
    endsAt: input.kickoffEndsAt,
  });

  return sendResendEmail({
    to: [input.email],
    subject,
    html,
    text,
    replyTo: productReplyTo(),
    attachments: [
      {
        filename: "esi-beta-kickoff.ics",
        content: Buffer.from(ics, "utf8").toString("base64"),
      },
    ],
  });
}
