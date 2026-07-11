import { sendResendEmail } from "@/lib/email/resend";

export type HeadLeadApplicationReceivedInput = {
  name: string;
  email: string;
};

function esc(value: string): string {
  return value.replace(/</g, "&lt;");
}

/** Confirm to the applicant that Esi received their Head Lead application. */
export async function sendHeadLeadApplicationReceivedEmail(
  input: HeadLeadApplicationReceivedInput,
) {
  const subject = "We received your Head Beta Lead application";
  const text = `Hi ${input.name},

The Esi team received your Paid Head Beta Lead application.

We will review and follow up about a short screening call. Replies come from admin@tryesi.com.

Esi
`;

  const html = `<!DOCTYPE html>
<html><body style="font-family: Georgia, serif; line-height: 1.6; max-width: 640px; margin: 0 auto; padding: 24px; color: #1a1a1a;">
  <p style="font-size: 12px; letter-spacing: 0.1em; text-transform: uppercase; color: #666;">Esi · Head Beta Lead</p>
  <h1 style="font-size: 24px; font-weight: 500;">Application received</h1>
  <p>Hi ${esc(input.name)},</p>
  <p>The Esi team received your Paid Head Beta Lead application.</p>
  <p>We will review and follow up about a short screening call. Replies come from <strong>admin@tryesi.com</strong>.</p>
  <p style="color:#888;margin-top:32px;">Esi</p>
</body></html>`;

  return sendResendEmail({
    to: [input.email],
    subject,
    html,
    text,
  });
}
