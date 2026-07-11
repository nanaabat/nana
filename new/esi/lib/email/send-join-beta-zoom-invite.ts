import { env } from "@/config/env";
import { ESI_BETA_ZOOM } from "@/lib/beta/esi-zoom";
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

function esc(value: string): string {
  return value.replace(/</g, "&lt;");
}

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

/** Rewritten Zoom invitation for the Esi beta kickoff. */
export async function sendJoinBetaZoomInvite(input: JoinBetaZoomInviteInput) {
  const when = formatKickoff(input.kickoffStartsAt);
  const z = ESI_BETA_ZOOM;

  const subject = `Zoom invite: ${z.topic} · ${when} ET`;

  const text = `Esi is inviting you to a scheduled Zoom meeting.

Topic: ${z.topic}
Your kickoff: ${when} ET

Join Zoom Meeting
${z.joinUrl}

Meeting ID: ${z.meetingIdDisplay}

Meeting chat link
${z.chatUrl}

One tap mobile
${z.oneTap.join("\n")}

Join by SIP
${z.sip}

Join instructions
${z.instructionsUrl}

A calendar invite (.ics) is attached so you can add this hour to your calendar.

${input.phone ? `We have your number on file for reminders: ${input.phone}\n` : ""}
See you there,
Esi
`;

  const html = `<!DOCTYPE html>
<html><body style="font-family: Georgia, serif; line-height: 1.6; max-width: 640px; margin: 0 auto; padding: 24px; color: #1a1a1a;">
  <p style="font-size: 12px; letter-spacing: 0.1em; text-transform: uppercase; color: #666;">Esi · Zoom invite</p>
  <h1 style="font-size: 24px; font-weight: 500; margin: 0 0 12px;">You are invited</h1>
  <p>Hi ${esc(input.name)}, Esi is inviting you to a scheduled Zoom meeting for the beta program.</p>
  <p><strong>Topic:</strong> ${esc(z.topic)}<br/>
  <strong>Your kickoff:</strong> ${esc(when)} ET</p>
  <p><a href="${esc(z.joinUrl)}" style="display:inline-block;background:#1a1a1a;color:#fff;text-decoration:none;padding:12px 20px;border-radius:999px;">Join Zoom Meeting</a></p>
  <p><strong>Meeting ID:</strong> ${esc(z.meetingIdDisplay)}</p>
  <p><strong>Meeting chat:</strong> <a href="${esc(z.chatUrl)}">${esc(z.chatUrl)}</a></p>
  <p><strong>One tap mobile</strong><br/>
  ${z.oneTap.map((line) => esc(line)).join("<br/>")}</p>
  <p><strong>Join by SIP:</strong> ${esc(z.sip)}</p>
  <p><a href="${esc(z.instructionsUrl)}">Full join instructions</a></p>
  <p style="font-size: 14px; color: #555;">A calendar file is attached. Open it to add this kickoff to your calendar.</p>
  ${
    input.phone
      ? `<p style="font-size: 14px; color: #555;">We will use ${esc(input.phone)} for text reminders before the call.</p>`
      : ""
  }
  <p style="color:#888;margin-top:32px;">Esi</p>
</body></html>`;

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
    replyTo: "admin@tryesi.com",
    attachments: [
      {
        filename: "esi-beta-kickoff.ics",
        content: Buffer.from(ics, "utf8").toString("base64"),
      },
    ],
  });
}
