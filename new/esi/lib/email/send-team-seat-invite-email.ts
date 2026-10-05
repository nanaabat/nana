import { ESI_EMAIL, emailCta, escHtml, renderEsiEmail, withEmailSocialText } from "@/lib/email/layout";
import { isResendConfigured, sendResendEmail } from "@/lib/email/resend";

export async function sendTeamSeatInviteEmail(input: {
  to: string;
  teamName: string;
  inviterLabel: string;
}): Promise<{ ok: true } | { ok: false; reason: string }> {
  if (!isResendConfigured()) return { ok: false, reason: "not_configured" };
  const acceptUrl = `${ESI_EMAIL.siteUrl.replace(/\/$/, "")}/account/members`;
  const html = renderEsiEmail({
    eyebrow: "Esi · Team",
    title: `A seat on ${input.teamName}`,
    bodyHtml: `
      <p style="margin:0 0 16px;">${escHtml(input.inviterLabel)} reserved a seat for you on <strong style="color:#0a0a0a;">${escHtml(input.teamName)}</strong>.</p>
      <p style="margin:0 0 16px;">Sign in with this email, then take the seat.</p>
      <p style="margin:0 0 16px;">${emailCta(acceptUrl, "Take this seat")}</p>`,
  });
  const text = withEmailSocialText(
    `${input.inviterLabel} reserved a seat for you on ${input.teamName}.\n\nSign in with this email, then take the seat.\n\n${acceptUrl}\n`,
  );
  const sent = await sendResendEmail({
    to: [input.to],
    subject: `Seat on ${input.teamName}`,
    html,
    text,
    replyTo: ESI_EMAIL.replyTo,
  });
  return sent.ok ? { ok: true } : { ok: false, reason: sent.reason };
}
