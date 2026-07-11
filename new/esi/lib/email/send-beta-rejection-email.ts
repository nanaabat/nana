import { isResendConfigured, sendResendEmail } from "@/lib/email/resend";
import { getRejectionReason } from "@/lib/beta/future-pipeline";
import { renderEsiEmail, withEmailSocialText } from "@/lib/email/layout";

export type BetaRejectionEmailInput = {
  to: string;
  rejectionReasonId?: string | null;
};

export type BetaRejectionEmailResult =
  | { ok: true; id: string }
  | { ok: false; reason: "not_configured" | "send_failed"; detail?: string };

function buildHtml(input: BetaRejectionEmailInput): string {
  const reason = getRejectionReason(input.rejectionReasonId);
  const reasonLine = reason
    ? `<p style="margin:0 0 16px;font-size:14px;color:#9a9a9a;">For context, we are prioritizing applicants where ${reason.label.toLowerCase()} is less of a blocker right now. That can change.</p>`
    : "";

  const bodyHtml = `
  <p style="margin:0 0 16px;">We reviewed your Esi beta application carefully. We are not able to offer a spot in this round.</p>
  <p style="margin:0 0 16px;">We would love to stay in contact. You're on our future options list for when the fit is stronger.</p>
  ${reasonLine}
  <p style="margin:0;">Thank you again for your interest in Esi.</p>`;

  return renderEsiEmail({
    eyebrow: "Esi · Beta",
    title: "Thank you for reaching out",
    bodyHtml,
  });
}

function buildText(input: BetaRejectionEmailInput): string {
  const reason = getRejectionReason(input.rejectionReasonId);
  const reasonLine = reason
    ? `\nFor context, we are prioritizing applicants where ${reason.label.toLowerCase()} is less of a blocker right now. That can change.\n`
    : "";

  return withEmailSocialText(`Thank you for reaching out

We reviewed your Esi beta application carefully. We are not able to offer a spot in this round.

We would love to stay in contact. You're on our future options list for when the fit is stronger.
${reasonLine}
Thank you again for your interest in Esi.

Esi`);
}

/** Thank-you + stay-in-touch email after admin rejects a beta application. */
export async function sendBetaRejectionEmail(
  input: BetaRejectionEmailInput,
): Promise<BetaRejectionEmailResult> {
  if (!isResendConfigured()) {
    return { ok: false, reason: "not_configured" };
  }
  return sendResendEmail({
    to: [input.to],
    subject: "Thank you for applying to Esi Beta",
    html: buildHtml(input),
    text: buildText(input),
  });
}
