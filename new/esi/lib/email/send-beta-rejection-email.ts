import { isResendConfigured, sendResendEmail } from "@/lib/email/resend";
import { getRejectionReason } from "@/lib/beta/future-pipeline";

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
    ? `<p style="font-size: 14px; color: #555;">For context, we are prioritizing applicants where ${reason.label.toLowerCase()} is less of a blocker right now. That can change.</p>`
    : "";

  return `<!DOCTYPE html>
<html>
<body style="font-family: Georgia, 'Times New Roman', serif; color: #1a1a1a; line-height: 1.6; max-width: 560px; margin: 0 auto; padding: 32px 24px;">
  <p style="font-size: 12px; letter-spacing: 0.12em; text-transform: uppercase; color: #666;">Esi · Beta</p>
  <h1 style="font-size: 28px; font-weight: 500; margin: 0 0 16px;">Thank you for reaching out</h1>
  <p>We reviewed your Esi beta application carefully. We are not able to offer a spot in this round.</p>
  <p>We would love to stay in contact for future opportunities. We have added you to our future options list so we can reach out when the fit is stronger.</p>
  ${reasonLine}
  <p>Thank you again for your interest in Esi.</p>
  <p style="font-size: 13px; color: #888; margin-top: 32px;">Esi</p>
</body>
</html>`;
}

function buildText(input: BetaRejectionEmailInput): string {
  const reason = getRejectionReason(input.rejectionReasonId);
  const reasonLine = reason
    ? `\nFor context, we are prioritizing applicants where ${reason.label.toLowerCase()} is less of a blocker right now. That can change.\n`
    : "";

  return `Thank you for reaching out

We reviewed your Esi beta application carefully. We are not able to offer a spot in this round.

We would love to stay in contact for future opportunities. We have added you to our future options list so we can reach out when the fit is stronger.
${reasonLine}
Thank you again for your interest in Esi.

Esi`;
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
